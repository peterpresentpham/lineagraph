import { describe, expect, it } from "vitest";
import {
  assignGenerations,
  buildFamilyTree,
  FamilyTreeCycleError,
  type FamilyRelation,
  type FamilyTree,
  type FamilyTreeOptions,
} from "./family-tree";

type Extra = Partial<Pick<FamilyRelation, "id" | "variant" | "disputed">>;

const relation = (
  type: FamilyRelation["type"],
  fromId: string,
  toId: string,
  extra: Extra,
): FamilyRelation => ({
  id: `${type}:${fromId}:${toId}:${extra.variant ?? ""}`,
  type,
  fromId,
  toId,
  variant: null,
  disputed: false,
  ...extra,
});
const parent = (from: string, to: string, extra: Extra = {}) =>
  relation("parent_of", from, to, extra);
const spouse = (a: string, b: string, extra: Extra = {}) => relation("spouse_of", a, b, extra);

type Options = Partial<Omit<FamilyTreeOptions, "fetchRelations">>;

const build = (relations: FamilyRelation[], options: Options = {}) =>
  buildFamilyTree({
    rootId: "R",
    up: 3,
    down: 3,
    limit: 100,
    ...options,
    fetchRelations: async (ids) =>
      relations.filter((r) => ids.includes(r.fromId) || ids.includes(r.toId)),
  });

const idsOf = (tree: FamilyTree) => tree.people.map((p) => p.id).sort();
const generationsOf = (tree: FamilyTree) =>
  Object.fromEntries(tree.people.map((p) => [p.id, p.generation]));
const hasMore = (tree: FamilyTree, id: string) =>
  tree.people.find((p) => p.id === id)!.hasMoreRelatives;

function expectConnected(tree: FamilyTree, rootId = "R") {
  const reached = new Set([rootId]);
  for (let size = 0; size !== reached.size;) {
    size = reached.size;
    for (const r of tree.relations) {
      if (reached.has(r.fromId)) reached.add(r.toId);
      if (reached.has(r.toId)) reached.add(r.fromId);
    }
  }
  expect([...reached].sort()).toEqual(idsOf(tree));
}

/** Small repeatable random numbers (mulberry32). */
function randomFrom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("buildFamilyTree: who is in the tree", () => {
  it("adds half-siblings and their other parent", async () => {
    const tree = await build([
      parent("F", "R"),
      parent("M", "R"),
      parent("F", "S"),
      parent("N", "S"),
    ]);
    expect(generationsOf(tree)).toEqual({ R: 0, S: 0, F: -1, M: -1, N: -1 });
    expect(tree.couples.map((c) => c.parentIds)).toEqual([
      ["F", "M"],
      ["F", "N"],
    ]);
  });

  it("does not invent the other parent", async () => {
    const tree = await build([parent("M", "R")]);
    expect(idsOf(tree)).toEqual(["M", "R"]);
    expect(tree.couples).toEqual([]);
  });

  it("includes a step-parent without spouse_of, and stops there", async () => {
    const tree = await build([parent("S", "R", { variant: "step" }), parent("G", "S")]);
    expect(generationsOf(tree)).toEqual({ R: 0, S: -1 });
    expect(hasMore(tree, "S")).toBe(true);
  });

  it("starts from a step-parent", async () => {
    const relations = [parent("R", "X", { variant: "step" })];
    expect(generationsOf(await build(relations, { down: 1 }))).toEqual({ R: 0, X: 1 });
    expect(idsOf(await build(relations, { down: 0 }))).toEqual(["R"]);
  });

  it("shows step-children of a sibling but not their own children", async () => {
    const tree = await build([
      parent("F", "R"),
      parent("F", "S"),
      parent("S", "N"),
      parent("S", "K", { variant: "step" }),
    ]);
    expect(idsOf(tree)).toEqual(["F", "K", "R", "S"]);
    expect(hasMore(tree, "S")).toBe(true);
  });

  it("walks on from a spouse who is also in the line", async () => {
    const tree = await build([
      spouse("R", "W"),
      parent("R", "X"),
      parent("X", "W"),
      parent("W", "Y"),
    ]);
    expect(tree.people).toHaveLength(4);
    expect(generationsOf(tree)).toEqual({ R: 0, X: 1, W: 2, Y: 3 });
  });

  it("walks on from a sibling who is also a descendant", async () => {
    const tree = await build([
      parent("F", "R"),
      parent("F", "S"),
      parent("R", "S"),
      parent("S", "Z"),
    ]);
    expect(tree.people).toHaveLength(4);
    expect(generationsOf(tree)).toEqual({ F: -1, R: 0, S: 1, Z: 2 });
  });

  it("takes no parents or siblings with up = 0", async () => {
    const tree = await build([parent("F", "R"), parent("F", "S"), parent("R", "C")], { up: 0 });
    expect(idsOf(tree)).toEqual(["C", "R"]);
    expect(hasMore(tree, "R")).toBe(true);
  });

  it("does not add co-parents above the top generation", async () => {
    const tree = await build([parent("F", "R"), parent("G", "F"), parent("H", "F")], { up: 1 });
    expect(idsOf(tree)).toEqual(["F", "R"]);
    expect(hasMore(tree, "F")).toBe(true);
  });

  it("does not add the parents of someone who only married in", async () => {
    const tree = await build([spouse("R", "W"), parent("A", "W"), parent("B", "W")]);
    expect(idsOf(tree)).toEqual(["R", "W"]);
    expect(hasMore(tree, "W")).toBe(true);
  });

  it("asks for each person once", async () => {
    const relations = [
      parent("F", "R"),
      parent("F", "S"),
      parent("R", "C"),
      parent("W", "C"),
      spouse("R", "W"),
      parent("C", "D"),
    ];
    const asked: string[] = [];
    await buildFamilyTree({
      rootId: "R",
      up: 3,
      down: 3,
      limit: 100,
      fetchRelations: async (ids) => {
        asked.push(...ids);
        return relations.filter((r) => ids.includes(r.fromId) || ids.includes(r.toId));
      },
    });
    expect(asked.sort()).toEqual(["C", "D", "F", "R", "S", "W"]);
  });
});

describe("buildFamilyTree: limit", () => {
  it("fills the last places one group at a time", async () => {
    const children = ["C1", "C2", "C3", "C4", "C5", "C6", "C7"];
    const tree = await build(
      [
        ...children.map((c) => parent("R", c)),
        spouse("C1", "W1"),
        parent("C1", "K", { variant: "step" }),
        spouse("C2", "W2"),
      ],
      { limit: 10 },
    );
    expect(idsOf(tree)).toEqual([...children, "R", "W1", "W2"]);
    expect(tree.truncated).toBe(true);
  });

  it("stays connected when cut, with and without disputed relations", async () => {
    const chain = (first: string, prefix: string, length: number) =>
      Array.from({ length }, (_, i) => parent(i ? `${prefix}${i}` : first, `${prefix}${i + 1}`));
    const relations = [
      parent("R", "D", { id: "a", disputed: true }),
      ...chain("D", "D", 9),
      ...Array.from({ length: 5 }, (_, i) => parent("R", `C${i}`)),
      ...Array.from({ length: 5 }, (_, i) => parent(`C${i}`, `G${i}`)),
      ...Array.from({ length: 5 }, (_, i) => spouse(`C${i}`, `W${i}`)),
      ...Array.from({ length: 4 }, (_, i) => parent(`G${i}`, `H${i}`)),
    ];
    const everyone = new Set(relations.flatMap((r) => [r.fromId, r.toId]));
    expect(everyone.size).toBe(30);

    const withDisputed = await build(relations, { limit: 10 });
    const certainOnly = await build(
      relations.filter((r) => !r.disputed),
      { limit: 10 },
    );
    for (const tree of [withDisputed, certainOnly]) {
      expect(tree.people).toHaveLength(10);
      expect(tree.truncated).toBe(true);
      expectConnected(tree);
    }
    expect(idsOf(withDisputed)).toContain("D");
    expect(idsOf(certainOnly)).not.toContain("D");
  });

  it("tells a cut by limit from the end of the generations", async () => {
    const line = ["R", "A", "B", "C", "D", "E"];
    const tree = await build(
      line.slice(1).map((id, i) => parent(line[i]!, id)),
      { down: 2 },
    );
    expect(idsOf(tree)).toEqual(["A", "B", "R"]);
    expect(tree.truncated).toBe(false);
    expect(hasMore(tree, "B")).toBe(true);
    expect(hasMore(tree, "A")).toBe(false);

    const nine = Array.from({ length: 9 }, (_, i) => parent("R", `C${i}`));
    const full = await build(nine, { limit: 10 });
    expect(full.people).toHaveLength(10);
    expect(full.truncated).toBe(false);
  });
});

describe("buildFamilyTree: couples", () => {
  it("pairs parents who have a child together without calling them married", async () => {
    const tree = await build([parent("A", "R"), parent("B", "R")]);
    expect(tree.couples).toEqual([
      { parentIds: ["A", "B"], variant: "biological", childIds: ["R"], married: false },
    ]);
    expect(tree.relations.some((r) => r.type === "spouse_of")).toBe(false);
  });

  it("groups the children of a married couple", async () => {
    const tree = await build([
      spouse("R", "W"),
      ...["Y", "X"].flatMap((child) => [parent("R", child), parent("W", child)]),
    ]);
    expect(tree.couples).toEqual([
      { parentIds: ["R", "W"], variant: "biological", childIds: ["X", "Y"], married: true },
    ]);
  });

  it("pairs adoptive parents apart from biological ones", async () => {
    const adoptive = { variant: "adoptive" };
    const tree = await build([
      parent("A", "R"),
      parent("B", "R", { variant: "biological" }),
      parent("C", "R", adoptive),
      parent("D", "R", adoptive),
    ]);
    expect(tree.couples.map((c) => [...c.parentIds, c.variant])).toEqual([
      ["A", "B", "biological"],
      ["C", "D", "adoptive"],
    ]);
  });

  it("keeps conflicting disputed parents out of couples", async () => {
    const tree = await build([
      parent("F1", "R", { disputed: true }),
      parent("F2", "R", { disputed: true }),
      parent("M", "R"),
    ]);
    expect(tree.couples).toEqual([]);
    expect(generationsOf(tree)).toEqual({ R: 0, M: -1, F1: -1, F2: -1 });
  });

  it("counts people, not rows", async () => {
    const tree = await build([
      parent("A", "R", { variant: "biological" }),
      parent("A", "R", { disputed: true }),
      parent("B", "R"),
    ]);
    expect(tree.couples.map((c) => c.parentIds)).toEqual([["A", "B"]]);
  });
});

describe("buildFamilyTree: generations", () => {
  it("keeps one or several spouses on the row of their partner", async () => {
    const tree = await build([spouse("R", "B"), spouse("C", "R")]);
    expect(generationsOf(tree)).toEqual({ R: 0, B: 0, C: 0 });
  });

  it("does not let a disputed parent decide the generation when another is certain", async () => {
    const tree = await build([
      parent("F", "R"),
      parent("E", "R", { disputed: true }),
      parent("R", "E"),
    ]);
    expect(generationsOf(tree)).toEqual({ F: -1, R: 0, E: 1 });
  });

  it("uses a disputed parent when it is the only one", async () => {
    const tree = await build([parent("F", "R", { disputed: true })]);
    expect(generationsOf(tree)).toEqual({ R: 0, F: -1 });
  });

  it("keeps a couple on different rows when one row would contradict a parent link", async () => {
    const direct = await build([
      parent("A", "B"),
      parent("B", "R"),
      parent("D", "R"),
      spouse("A", "R"),
      spouse("A", "D"),
    ]);
    expect(generationsOf(direct)).toEqual({ A: -2, D: -2, B: -1, R: 0 });

    // A and D only conflict once A and B are on one row.
    const afterMerge = await build([
      parent("R", "A"),
      parent("R", "B"),
      parent("R", "D"),
      parent("B", "D"),
      spouse("A", "B", { id: "1" }),
      spouse("A", "D", { id: "2" }),
    ]);
    expect(generationsOf(afterMerge)).toEqual({ R: 0, A: 1, B: 1, D: 2 });
  });

  it("moves ancestors up rather than the centre when spouses are a generation apart", async () => {
    const niece = await build([
      parent("F", "R"),
      parent("F", "P"),
      parent("P", "W"),
      spouse("R", "W"),
    ]);
    expect(generationsOf(niece)).toEqual({ R: 0, W: 0, P: -1, F: -2 });

    const parents = await build([
      parent("F", "R"),
      parent("M", "R"),
      spouse("F", "M"),
      parent("G", "F"),
      parent("F2", "M"),
      parent("F3", "F2"),
    ]);
    expect(generationsOf(parents)).toEqual({ R: 0, F: -1, M: -1, G: -2, F2: -2, F3: -3 });
  });

  it("rejects a cycle of parents", async () => {
    await expect(build([parent("R", "B"), parent("B", "R")])).rejects.toThrow(FamilyTreeCycleError);
    const step = await build([parent("R", "B"), parent("B", "R", { variant: "step" })]);
    expect(generationsOf(step)).toEqual({ R: 0, B: 1 });
  });

  it("never reports a cycle because of a disputed link", async () => {
    const relations = [
      spouse("R", "X"),
      parent("R", "E"),
      parent("X", "E"),
      parent("F", "X"),
      parent("E", "X", { disputed: true }),
    ];
    for (const down of [1, 2]) {
      const generations = generationsOf(await build(relations, { down }));
      expect(generations.E).toBeGreaterThan(generations.X!);
    }
  });

  it("gives everyone a generation and keeps children below deciding parents", async () => {
    for (let seed = 1; seed <= 100; seed++) {
      const random = randomFrom(seed);
      const size = 5 + Math.floor(random() * 20);
      const ids = Array.from({ length: size }, (_, i) => `p${String(i).padStart(2, "0")}`);
      const pick = () => Math.floor(random() * size);
      const relations: FamilyRelation[] = [];
      for (let i = 0; i < size * 2; i++) {
        const [a, b] = [pick(), pick()].sort((x, y) => x - y) as [number, number];
        if (a === b) continue;
        const extra = { id: String(i).padStart(3, "0"), disputed: random() < 0.2 };
        if (random() < 0.25) relations.push(spouse(ids[a]!, ids[b]!, extra));
        else {
          const variant = random() < 0.2 ? "step" : random() < 0.2 ? "adoptive" : null;
          relations.push(parent(ids[a]!, ids[b]!, { ...extra, variant }));
        }
      }
      const rootId = ids[pick()]!;
      const tree = await build(relations, { rootId });
      expectConnected(tree, rootId);
      const generations = generationsOf(tree);
      expect(generations[rootId]).toBe(0);
      expect(Object.values(generations).every(Number.isInteger)).toBe(true);

      const descent = tree.relations.filter((r) => r.type === "parent_of" && r.variant !== "step");
      for (const r of descent) {
        const otherIsCertain = descent.some((o) => o.toId === r.toId && !o.disputed);
        if (r.disputed && otherIsCertain) continue;
        expect(generations[r.toId], `seed ${seed}`).toBeGreaterThan(generations[r.fromId]!);
      }
    }
  });

  it("refuses people who are not linked to the root", () => {
    expect(() => assignGenerations("R", ["R", "X"], [])).toThrow("not linked");
  });
});
