import type { NodeChange } from "@xyflow/react";
import { GAP, NODE_WIDTH, layout, overlaps, type Pos } from "./shared";
import type { GraphEdge, GraphNode } from "./types";

/**
 * A fresh layout of a graph that has grown. The node the viewer expanded (`anchorId`) and the ones
 * they dragged (`pinned`) stay exactly where they are; any other node that would cover one already
 * placed slides right along its row.
 */
export function relayout({
  nodes,
  edges,
  current,
  anchorId,
  pinned,
}: {
  nodes: GraphNode[];
  edges: GraphEdge[];
  current: ReadonlyMap<string, Pos>;
  anchorId: string;
  pinned: ReadonlySet<string>;
}): Map<string, Pos> {
  const positions = layout(nodes, edges);
  const before = current.get(anchorId);
  const after = positions.get(anchorId);
  if (before && after) {
    const dx = before.x - after.x;
    const dy = before.y - after.y;
    for (const [id, p] of positions) positions.set(id, { x: p.x + dx, y: p.y + dy });
    // Not left to the sum above, which may be off by a rounding error.
    positions.set(anchorId, before);
  }

  const fixed = new Set([anchorId]);
  for (const id of pinned) {
    const position = current.get(id);
    if (!position || !positions.has(id)) continue;
    positions.set(id, position);
    fixed.add(id);
  }

  const placed: Pos[] = [];
  const free: [string, Pos][] = [];
  for (const entry of positions) {
    if (fixed.has(entry[0])) placed.push(entry[1]);
    else free.push(entry);
  }
  free.sort(([idA, a], [idB, b]) => a.y - b.y || a.x - b.x || (idA < idB ? -1 : 1));
  for (const [id, { x, y }] of free) {
    const position = { x, y };
    for (;;) {
      const blocker = placed.find((p) => overlaps(position, p));
      if (!blocker) break;
      // Always moves at least a little, so a rounding error cannot make this loop forever.
      position.x = Math.max(blocker.x + NODE_WIDTH + GAP, position.x + 0.01);
    }
    placed.push(position);
    positions.set(id, position);
  }
  return positions;
}

/** The nodes the viewer is really dragging, not those moved or measured by code. */
export function draggedIds(changes: NodeChange[]): string[] {
  return changes.flatMap((c) => (c.type === "position" && c.dragging === true ? [c.id] : []));
}
