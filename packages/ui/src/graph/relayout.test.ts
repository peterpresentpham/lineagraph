import type { NodeChange } from "@xyflow/react";
import { describe, expect, it } from "vitest";
import { draggedIds, relayout } from "./relayout";
import { layout, overlaps, type Pos } from "./shared";
import type { GraphEdge, GraphNode } from "./types";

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
const child = (source: string, target: string): GraphEdge => ({
  id: `${source}:${target}`,
  source,
  target,
  type: "parent_of",
  typeLabel: "parent_of",
  category: "family",
  symmetric: false,
  text: null,
  disputed: false,
});

// Root R with children A, B and C on screen; expanding A then adds its three children.
const before = { nodes: ["R", "A", "B", "C"], edges: ["A", "B", "C"].map((id) => child("R", id)) };
const nodes = [...before.nodes, "A1", "A2", "A3"].map(node);
const edges = [...before.edges, ...["A1", "A2", "A3"].map((id) => child("A", id))];
const current = layout(before.nodes.map(node), before.edges);

/** Fails for any two boxes that overlap, unless both had to stay where they were. */
function expectNoOverlap(positions: Map<string, Pos>, fixed: string[]) {
  for (const [a, posA] of positions) {
    for (const [b, posB] of positions) {
      if (a >= b || (fixed.includes(a) && fixed.includes(b))) continue;
      expect(overlaps(posA, posB), `${a} and ${b} overlap`).toBe(false);
    }
  }
}

describe("relayout", () => {
  it("keeps the clicked node and dragged nodes in place", () => {
    const moved = new Map(current).set("B", { x: 1234, y: 567 });
    const pinned = new Set(["B"]);
    const positions = relayout({ nodes, edges, current: moved, anchorId: "A", pinned });
    expect(positions.size).toBe(nodes.length);
    expect(positions.get("A")).toEqual(current.get("A"));
    expect(positions.get("B")).toEqual({ x: 1234, y: 567 });
    expectNoOverlap(positions, ["A", "B"]);
  });

  it("moves every other overlapping node", () => {
    // Where C would go if nothing were dragged: B is dropped exactly there.
    const free = relayout({ nodes, edges, current, anchorId: "A", pinned: new Set() });
    const spot = free.get("C")!;
    const dropped = new Map(current).set("B", spot);
    const input = { nodes, edges, anchorId: "A", pinned: new Set(["B"]) };
    const positions = relayout({ ...input, current: dropped });
    expect(positions.get("B")).toEqual(spot);
    expect(positions.get("C")).not.toEqual(spot);
    expect(positions.get("C")!.y).toBe(spot.y);
    expectNoOverlap(positions, ["A", "B"]);

    // Dropped on the clicked node itself: both stay, everything else keeps clear of them.
    const onAnchor = current.get("A")!;
    const stacked = relayout({ ...input, current: new Map(current).set("B", onAnchor) });
    expect([stacked.get("A"), stacked.get("B")]).toEqual([onAnchor, onAnchor]);
    expectNoOverlap(stacked, ["A", "B"]);
  });

  it("records only real drags", () => {
    const position = { x: 1, y: 1 };
    const changes: NodeChange[] = [
      { type: "position", id: "dragging", position, dragging: true },
      { type: "position", id: "dropped", position, dragging: false },
      { type: "position", id: "by-code", position },
      { type: "dimensions", id: "measured", dimensions: { width: 1, height: 1 } },
    ];
    expect(draggedIds(changes)).toEqual(["dragging"]);

    // Nothing dragged, as after a reload: only the clicked node is sure to stay.
    const moved = new Map(current).set("B", { x: 1234, y: 567 });
    const positions = relayout({
      nodes,
      edges,
      current: moved,
      anchorId: "A",
      pinned: new Set(),
    });
    expect(positions.get("A")).toEqual(current.get("A"));
    expect(positions.get("B")).not.toEqual({ x: 1234, y: 567 });
  });
});
