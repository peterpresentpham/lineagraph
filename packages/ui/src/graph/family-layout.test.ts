import { describe, expect, it } from "vitest";
import { familyLayout, type FamilyLine } from "./family-layout";
import { NODE_HEIGHT, NODE_WIDTH, type Pos } from "./shared";
import type { FamilyTreeData } from "./types";

type Edge = FamilyTreeData["edges"][number];
type Extra = Partial<Pick<Edge, "variant" | "disputed">>;

const relation = (type: string, source: string, target: string, extra: Extra): Edge => ({
  id: `${type}:${source}:${target}:${extra.variant ?? ""}`,
  source,
  target,
  type,
  typeLabel: type,
  category: "family",
  symmetric: type === "spouse_of",
  text: null,
  disputed: false,
  variant: null,
  ...extra,
});
const parent = (a: string, b: string, extra: Extra = {}) => relation("parent_of", a, b, extra);
const spouse = (a: string, b: string, extra: Extra = {}) => relation("spouse_of", a, b, extra);
const parents = (a: string, b: string, child: string, extra: Extra = {}) => [
  parent(a, child, extra),
  parent(b, child, extra),
];
const kindOf = (e: Edge) =>
  e.variant === "step" || e.variant === "adoptive" ? e.variant : "biological";

/** A tree as the API sends it: the first person is the root, and couples come from the edges. */
function makeTree(generations: Record<string, number>, edges: Edge[]): FamilyTreeData {
  const couples: FamilyTreeData["couples"] = [];
  const isPair = (e: Edge, pair: string[]) => pair.includes(e.source) && pair.includes(e.target);
  for (const child of Object.keys(generations)) {
    for (const variant of ["adoptive", "biological"] as const) {
      const certain = edges.filter(
        (e) => e.type === "parent_of" && e.target === child && !e.disputed && kindOf(e) === variant,
      );
      const pair = [...new Set(certain.map((e) => e.source))].sort();
      if (pair.length !== 2) continue;
      const known = couples.find(
        (c) => c.variant === variant && c.parentIds.join() === pair.join(),
      );
      if (known) known.childIds.push(child);
      else {
        couples.push({
          parentIds: pair as [string, string],
          variant,
          childIds: [child],
          married: edges.some((e) => e.type === "spouse_of" && isPair(e, pair)),
        });
      }
    }
  }
  const people = Object.entries(generations).map(([id, generation]) => ({
    id,
    slug: id,
    kind: "person" as const,
    name: id,
    sex: null,
    birth: null,
    death: null,
    offices: [],
    generation,
    hasMoreRelatives: false,
  }));
  return { rootId: people[0]!.id, people, edges, couples, truncated: false };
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

function randomTree(seed: number): FamilyTreeData {
  const random = randomFrom(seed);
  const size = 5 + Math.floor(random() * 20);
  const ids = Array.from({ length: size }, (_, i) => `p${String(i).padStart(2, "0")}`);
  const generations = Object.fromEntries(
    ids.map((id, i) => [id, i === 0 ? 0 : Math.floor(random() * 5) - 2]),
  );
  const pick = () => ids[Math.floor(random() * size)]!;
  const edges = new Map<string, Edge>();
  for (let i = 0; i < size * 2; i++) {
    const [a, b] = [pick(), pick()];
    if (a === b) continue;
    const disputed = random() < 0.2;
    const variant = random() < 0.2 ? "step" : random() < 0.2 ? "adoptive" : null;
    let edge = parent(a, b, { disputed, variant });
    if (random() < 0.3) edge = spouse(a, b, { disputed });
    // Only step and disputed links may go sideways or upwards.
    else if (!disputed && variant !== "step" && generations[a]! >= generations[b]!) continue;
    edges.set(edge.id, edge);
  }
  return makeTree(generations, [...edges.values()]);
}

const wives = ["W1", "W2", "W3", "W4"];
const samples: Record<string, FamilyTreeData> = {
  couple: makeTree({ A: 0, B: 0, X: 1, Y: 1 }, [
    spouse("A", "B"),
    ...parents("A", "B", "X"),
    ...parents("A", "B", "Y"),
  ]),
  fourWives: makeTree(
    { H: 0, W1: 0, W2: 0, W3: 0, W4: 0, C1: 1, C2: 1, C3: 1, C4: 1 },
    wives.flatMap((wife, i) => [spouse("H", wife), ...parents("H", wife, `C${i + 1}`)]),
  ),
  unmarried: makeTree({ X: 0, A: -1, B: -1 }, parents("A", "B", "X")),
  parentsOnDifferentRows: makeTree({ X: 0, A: -2, B: -1 }, [
    spouse("A", "B"),
    parent("A", "B"),
    ...parents("A", "B", "X"),
  ]),
  childTwoRowsBelow: makeTree({ A: 0, B: 1, X: 2, M: 1, N: 1 }, [
    parent("A", "B"),
    parent("A", "M"),
    parent("A", "N"),
    parent("A", "X"),
    parent("B", "X"),
  ]),
  biologicalAndAdoptiveParents: makeTree({ X: 0, A: -1, B: -1, C: -1, D: -1 }, [
    ...parents("A", "B", "X"),
    ...parents("C", "D", "X", { variant: "adoptive" }),
  ]),
  stepParentOnSameRow: makeTree({ R: 0, S: 0, F: -1 }, [
    parent("F", "R"),
    parent("F", "S"),
    parent("S", "R", { variant: "step" }),
  ]),
  stepParentBelowChild: makeTree({ R: 0, S: 1 }, [parent("S", "R", { variant: "step" })]),
  disputed: makeTree({ R: 0, M: -1, F1: -1, F2: -1 }, [
    parent("M", "R"),
    parent("F1", "R", { disputed: true }),
    parent("F2", "R", { disputed: true }),
  ]),
  mixedChildren: makeTree({ A: 0, B: 0, X: 1, Y: 1, Z: 1 }, [
    spouse("A", "B"),
    ...parents("A", "B", "X"),
    ...parents("A", "B", "Y", { variant: "adoptive" }),
    ...parents("A", "B", "Z", { variant: "adoptive" }),
  ]),
  // Two long lines through slots of neighbouring rows, which meet in the gap between those rows.
  longLines: makeTree({ A: 0, B: 0, M: 1, N: 2, X: 3, Y: 3 }, [
    parent("A", "M"),
    parent("M", "N"),
    parent("N", "X"),
    parent("A", "Y"),
    parent("B", "X"),
  ]),
  // Whichever lane comes first, these two lines overlap if ports can share an x.
  crossed: makeTree({ P1: 0, P2: 0, C1: 1, C2: 1 }, [
    parent("P1", "C1"),
    parent("P1", "C2", { variant: "step" }),
    parent("P2", "C2"),
    parent("P2", "C1", { variant: "step" }),
  ]),
};
const everyTree: [string, FamilyTreeData][] = [
  ...Object.entries(samples),
  ...Array.from({ length: 100 }, (_, i): [string, FamilyTreeData] => [
    `random ${i + 1}`,
    randomTree(i + 1),
  ]),
];

type Segment = { from: Pos; to: Pos };
const segmentsOf = (line: FamilyLine): Segment[] =>
  line.points.slice(1).map((to, i) => ({ from: line.points[i]!, to }));

const crossesBox = ({ from, to }: Segment, box: Pos) =>
  Math.max(from.x, to.x) > box.x &&
  Math.min(from.x, to.x) < box.x + NODE_WIDTH &&
  Math.max(from.y, to.y) > box.y &&
  Math.min(from.y, to.y) < box.y + NODE_HEIGHT;

/** How long a stretch two segments have in common; 0 when they only cross. */
function sharedLength(a: Segment, b: Segment): number {
  for (const [along, across] of [
    ["x", "y"],
    ["y", "x"],
  ] as const) {
    const onOneLine = [a.to, b.from, b.to].every((p) => Math.abs(p[across] - a.from[across]) < 1);
    if (!onOneLine) continue;
    const end = Math.min(
      Math.max(a.from[along], a.to[along]),
      Math.max(b.from[along], b.to[along]),
    );
    const start = Math.max(
      Math.min(a.from[along], a.to[along]),
      Math.min(b.from[along], b.to[along]),
    );
    return Math.max(0, end - start);
  }
  return 0;
}

/** Lines from one joint, or of one kind from one parent, may share their first part. */
function sourceOf(line: FamilyLine): string {
  if (line.kind === "couple") return line.id;
  return [...line.parents, line.style, line.disputed].join(" ");
}

describe("familyLayout", () => {
  it("puts each generation on its own row, without overlapping boxes", () => {
    for (const [name, tree] of everyTree) {
      const { positions } = familyLayout(tree);
      expect(positions.get(tree.rootId)!.x, name).toBe(0);
      for (const a of tree.people) {
        for (const b of tree.people) {
          if (a.id === b.id) continue;
          const [pa, pb] = [positions.get(a.id)!, positions.get(b.id)!];
          const message = `${name}: ${a.id}, ${b.id}`;
          expect(Math.sign(pa.y - pb.y), message).toBe(Math.sign(a.generation - b.generation));
          if (pa.y === pb.y) {
            expect(Math.abs(pa.x - pb.x), message).toBeGreaterThanOrEqual(NODE_WIDTH + 32);
          }
        }
      }
    }
  });

  it("keeps partners side by side", () => {
    const order = (tree: FamilyTreeData, ids: string[]) => {
      const { positions } = familyLayout(tree);
      return [...ids].sort((a, b) => positions.get(a)!.x - positions.get(b)!.x);
    };
    expect(order(samples.fourWives!, ["H", ...wives])[2]).toBe("H");
    const inLaws = makeTree({ A: 0, S: 0, T: 0, B: 0, F: -1 }, [
      spouse("A", "B"),
      ...["A", "S", "T"].map((child) => parent("F", child)),
    ]);
    const row = order(inLaws, ["A", "S", "T", "B"]);
    expect(Math.abs(row.indexOf("A") - row.indexOf("B"))).toBe(1);
  });

  it("never draws a line through another box", () => {
    for (const [name, tree] of everyTree) {
      const { lines, positions } = familyLayout(tree);
      for (const line of lines) {
        for (const segment of segmentsOf(line)) {
          const { from, to } = segment;
          expect(from.x === to.x || from.y === to.y, `${name}: ${line.id} is slanted`).toBe(true);
          const crossed = [...positions].filter(([, box]) => crossesBox(segment, box));
          expect(crossed, `${name}: ${line.id}`).toEqual([]);
        }
      }
    }
  });

  it("never lets lines of different families share a segment", () => {
    for (const [name, tree] of everyTree) {
      const { lines } = familyLayout(tree);
      lines.forEach((a, i) => {
        for (const b of lines.slice(i + 1)) {
          if (sourceOf(a) === sourceOf(b)) continue;
          const shared = Math.max(
            ...segmentsOf(a).flatMap((s) => segmentsOf(b).map((t) => sharedLength(s, t))),
          );
          expect(shared, `${name}: ${a.id}, ${b.id}`).toBeLessThanOrEqual(1);
        }
      });
    }
  });

  it("starts and ends every line on the edge of its boxes, or on a joint", () => {
    for (const [name, tree] of everyTree) {
      const { lines, positions, joints } = familyLayout(tree);
      const touches = (point: Pos, id: string) => {
        const box = positions.get(id)!;
        const onEdge = point.y === box.y || point.y === box.y + NODE_HEIGHT;
        return onEdge && point.x > box.x && point.x < box.x + NODE_WIDTH;
      };
      for (const line of lines) {
        const ends = [line.points[0]!, line.points.at(-1)!];
        const message = `${name}: ${line.id}`;
        if (line.kind === "child" && line.parents.length === 2) {
          expect(joints, message).toContainEqual(ends[0]);
          expect(touches(ends[1]!, line.child), message).toBe(true);
          continue;
        }
        const ids = line.kind === "couple" ? line.partners : [line.parents[0]!, line.child];
        for (const id of ids) {
          expect(
            ends.some((end) => touches(end, id)),
            message,
          ).toBe(true);
        }
      }
    }
  });

  it("joins children to their own couple", () => {
    const { lines, joints } = familyLayout(samples.fourWives!);
    expect(joints).toHaveLength(4);
    wives.forEach((wife, i) => {
      const couple = lines.find((l) => l.kind === "couple" && l.partners.includes(wife))!;
      const child = lines.find((l) => l.kind === "child" && l.child === `C${i + 1}`)!;
      expect(child).toMatchObject({ parents: ["H", wife] });
      const [start] = child.points;
      const xs = couple.points.map((p) => p.x);
      expect(start!.y).toBe(couple.points[1]!.y);
      expect(start!.x).toBeGreaterThan(Math.min(...xs));
      expect(start!.x).toBeLessThan(Math.max(...xs));
    });

    const mixed = familyLayout(samples.mixedChildren!);
    expect(mixed.joints).toHaveLength(2);
    expect(mixed.lines.filter((l) => l.kind === "couple")).toHaveLength(1);
  });

  it("draws every relation", () => {
    for (const [name, tree] of everyTree) {
      const { lines } = familyLayout(tree);
      for (const e of tree.edges) {
        const isDrawn = lines.some((l) =>
          e.type === "spouse_of"
            ? l.kind === "couple" &&
              l.style === "spouse" &&
              l.partners.includes(e.source) &&
              l.partners.includes(e.target)
            : l.kind === "child" &&
              l.parents.includes(e.source) &&
              l.child === e.target &&
              l.style === kindOf(e),
        );
        expect(isDrawn, `${name}: ${e.id}`).toBe(true);
      }
    }
  });

  it("keeps couples that share a child but are not married distinct", () => {
    const styles = (tree: FamilyTreeData) =>
      familyLayout(tree).lines.flatMap((l) => (l.kind === "couple" ? [l.style] : []));
    expect(styles(samples.unmarried!)).toEqual(["parents"]);
    expect(styles(samples.couple!)).toEqual(["spouse"]);
  });

  it("marks a link as disputed only when every row about it is", () => {
    const disputedOf = (edges: Edge[]) =>
      familyLayout(makeTree({ A: 0, B: 0 }, edges)).lines.map((l) => l.disputed);
    const disputed = spouse("A", "B", { disputed: true });
    expect(disputedOf([disputed])).toEqual([true]);
    expect(disputedOf([disputed, spouse("B", "A")])).toEqual([false]);
  });

  it("keeps joints clear of unrelated lines when there is room", () => {
    const tree = makeTree({ H: 0, W1: 0, W2: 0, W3: 0, W4: 0, C1: 1, C2: 1, N: 1, C3: 1, C4: 1 }, [
      ...[1, 2, 4].map((i) => spouse("H", `W${i}`)),
      ...[1, 2, 3, 4].flatMap((i) => parents("H", `W${i}`, `C${i}`)),
      ...parents("H", "W2", "N", { variant: "adoptive" }),
    ]);
    const { lines, joints } = familyLayout(tree);
    expect(joints).toHaveLength(5);
    for (const joint of joints) {
      for (const line of lines) {
        const [start] = line.points;
        if (start!.x === joint.x && start!.y === joint.y) continue;
        for (const { from, to } of segmentsOf(line)) {
          if (from.x === to.x) expect(Math.abs(from.x - joint.x)).toBeGreaterThanOrEqual(12);
        }
      }
    }
  });

  it("draws a straight line down to a child right below", () => {
    const { lines } = familyLayout(makeTree({ A: 0, X: 1 }, [parent("A", "X")]));
    expect(lines).toHaveLength(1);
    expect(lines[0]!.points).toHaveLength(2);
  });

  it("gives the same result for the same tree", () => {
    for (const [name, tree] of everyTree) {
      expect(familyLayout(tree), name).toEqual(familyLayout(structuredClone(tree)));
    }
  });
});
