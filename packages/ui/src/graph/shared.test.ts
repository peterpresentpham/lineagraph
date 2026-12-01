import { describe, expect, it } from "vitest";
import { GAP, NODE_HEIGHT, NODE_WIDTH, buildEdges, edgeDash, layout, type Pos } from "./shared";
import type { GraphEdge, GraphNode } from "./types";

const STEP = NODE_WIDTH + GAP;

const node = (id: string): GraphNode => ({
  id,
  slug: id,
  kind: "person",
  name: id,
  sex: null,
  birth: null,
  death: null,
  offices: [],
});

const symmetricTypes = ["spouse_of", "sibling_of"];
const edge = (type: string, source: string, target: string, extra = {}): GraphEdge => ({
  id: `${type}:${source}:${target}`,
  source,
  target,
  type,
  typeLabel: type,
  category: "family",
  symmetric: symmetricTypes.includes(type),
  text: null,
  disputed: false,
  ...extra,
});

/** Lays out the nodes the edges mention, and checks that no two boxes overlap. */
function place(edges: GraphEdge[]) {
  const ids = [...new Set(edges.flatMap((e) => [e.source, e.target]))];
  const positions = layout(ids.map(node), edges);
  const at = (id: string) => positions.get(id)!;
  for (const a of ids) {
    for (const b of ids) {
      if (a >= b) continue;
      const apart =
        Math.abs(at(a).x - at(b).x) >= NODE_WIDTH || Math.abs(at(a).y - at(b).y) >= NODE_HEIGHT;
      expect(apart, `${a} and ${b} overlap`).toBe(true);
    }
  }
  return at;
}

describe("edgeDash", () => {
  it("draws spouses and siblings differently", () => {
    const spouse = edge("spouse_of", "A", "B");
    const sibling = edge("sibling_of", "A", "B");
    expect(edgeDash(spouse)).toBe("6 4");
    expect(edgeDash(sibling)).toBe("10 3 2 3");
    expect(edgeDash({ ...spouse, disputed: true })).toBe("2 4");
    expect(edgeDash({ ...sibling, disputed: true })).toBe("2 4");
  });
});

describe("layout", () => {
  it("keeps siblings out of a couple", () => {
    const at = place([edge("sibling_of", "A", "B"), edge("spouse_of", "A", "S")]);
    expect(new Set([at("A").y, at("S").y, at("B").y]).size).toBe(1);
    expect(Math.abs(at("A").x - at("S").x)).toBe(STEP);
    const [left, right] = [at("A").x, at("S").x].sort((a, b) => a - b);
    expect(at("B").x < left! || at("B").x > right!).toBe(true);
  });

  it("does not move a sibling to or below their child", () => {
    const at = place([
      edge("parent_of", "P", "A"),
      edge("sibling_of", "A", "B"),
      edge("parent_of", "B", "C"),
    ]);
    expect(at("B").y).toBeLessThan(at("C").y);
  });

  it("moves a sibling together with their spouse", () => {
    const at = place([
      edge("parent_of", "P", "A"),
      edge("sibling_of", "A", "B"),
      edge("spouse_of", "B", "T"),
    ]);
    expect([at("B").y, at("T").y]).toEqual([at("A").y, at("A").y]);
    expect(Math.abs(at("B").x - at("T").x)).toBe(STEP);
    expect(at("A").x).toBeLessThan(Math.min(at("B").x, at("T").x));
  });

  it("never lifts a couple to their parent's row", () => {
    const at = place([
      edge("parent_of", "P", "A"),
      edge("parent_of", "G", "H"),
      edge("parent_of", "H", "T"),
      edge("spouse_of", "T", "B"),
      edge("sibling_of", "A", "B"),
    ]);
    expect(at("T").y).toBeGreaterThan(at("H").y);
    expect(at("B").y).toBe(at("T").y);
  });

  it("keeps a chain of spouses together", () => {
    const at = place([
      edge("parent_of", "P", "X"),
      edge("spouse_of", "A", "S"),
      edge("spouse_of", "X", "A"),
    ]);
    expect(new Set([at("A").y, at("S").y, at("X").y]).size).toBe(1);
    expect(at("X").y).toBeGreaterThan(at("P").y);
    const xs = [at("A").x, at("S").x, at("X").x].sort((a, b) => a - b);
    expect([xs[1]! - xs[0]!, xs[2]! - xs[1]!]).toEqual([STEP, STEP]);
  });

  it("does not move a couple to or below their child", () => {
    const at = place([
      edge("parent_of", "P1", "P2"),
      edge("parent_of", "P2", "P3"),
      edge("parent_of", "P3", "X"),
      edge("parent_of", "A", "K"),
      edge("parent_of", "S", "K"),
      edge("spouse_of", "A", "S"),
      edge("spouse_of", "X", "A"),
    ]);
    expect(at("A").y).toBe(at("S").y);
    expect(at("A").y).toBeLessThan(at("K").y);
    expect(at("X").y).toBeGreaterThan(at("P3").y);
    expect(at("X").y).not.toBe(at("A").y);
  });
});

describe("buildEdges", () => {
  const sameRow: [string, Pos][] = [
    ["than-tong", { x: 0, y: 0 }],
    ["chan-tong", { x: 300, y: 0 }],
  ];
  const twoRows: [string, Pos][] = [
    ["than-tong", { x: 0, y: 0 }],
    ["chan-tong", { x: 100, y: 164 }],
  ];
  const succession = [
    edge("successor_of", "chan-tong", "than-tong", { category: "politics" }),
    edge("successor_of", "than-tong", "chan-tong", { category: "politics" }),
  ];
  const parent = edge("parent_of", "than-tong", "chan-tong");

  it("routes the Thần Tông – Chân Tông edges separately", () => {
    for (const edges of [succession, [...succession, parent]]) {
      for (const positions of [sameRow, twoRows]) {
        const drawn = buildEdges(edges, new Map(positions));
        const shapes = drawn.map((d) => {
          const ends = [`${d.source}.${d.sourceHandle}`, `${d.target}.${d.targetHandle}`];
          return JSON.stringify([d.type, ends.sort(), d.data?.offset]);
        });
        expect(new Set(shapes).size).toBe(edges.length);
        if (positions === sameRow) {
          expect(new Set(drawn.map((d) => d.data?.offset)).size).toBe(edges.length);
        }
        drawn.forEach((d, i) => {
          const atTarget = d.target === edges[i]!.target;
          expect(Boolean(d.markerEnd)).toBe(atTarget);
          expect(Boolean(d.markerStart)).toBe(!atTarget);
        });
      }
    }
  });

  it("joins boxes that are side by side but not level by their sides", () => {
    const nearlyLevel: [string, Pos][] = [
      ["than-tong", { x: 0, y: 0 }],
      ["chan-tong", { x: -300, y: NODE_HEIGHT - 1 }],
    ];
    const drawn = buildEdges([...succession, parent], new Map(nearlyLevel));
    expect(drawn.map((d) => d.data?.axis)).toEqual(["y", "y", "y"]);
    expect(drawn.every((d) => !["b", "t"].includes(d.sourceHandle!))).toBe(true);
    // A single edge keeps the usual 10 px limit.
    expect(buildEdges([parent], new Map(nearlyLevel))[0]!.sourceHandle).toBe("b");
  });

  it("bends every extra edge between two rows by its own offset", () => {
    const edges = ["a", "b", "c", "d", "e"].map((type) => edge(type, "than-tong", "chan-tong"));
    const drawn = buildEdges(edges, new Map(twoRows));
    const handles = drawn.map((d) => `${d.sourceHandle}-${d.targetHandle}`);
    expect(new Set(handles)).toEqual(new Set(["b-t"]));
    expect(drawn.map((d) => d.type)).toEqual([
      "smoothstep",
      "offset",
      "offset",
      "offset",
      "offset",
    ]);
    expect(drawn.map((d) => d.data)).toEqual([
      undefined,
      { axis: "x", offset: -80 },
      { axis: "x", offset: 80 },
      { axis: "x", offset: -160 },
      { axis: "x", offset: 160 },
    ]);

    // A pair's only edge is drawn as before: side to side when on one row or symmetric.
    const single = (e: GraphEdge, positions: [string, Pos][]) => {
      const [d] = buildEdges([e], new Map(positions));
      return [d!.type, d!.source, d!.sourceHandle, d!.targetHandle, d!.data];
    };
    expect(single(parent, twoRows)).toEqual(["smoothstep", "than-tong", "b", "t", undefined]);
    expect(single(parent, sameRow)).toEqual(["straight", "than-tong", "r", "lt", undefined]);
    expect(single(succession[0]!, twoRows)).toEqual([
      "smoothstep",
      "than-tong",
      "b",
      "t",
      undefined,
    ]);
    const spouse = edge("spouse_of", "chan-tong", "than-tong");
    expect(single(spouse, twoRows)).toEqual(["straight", "chan-tong", "l", "rt", undefined]);
  });
});
