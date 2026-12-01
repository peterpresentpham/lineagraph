import type { GraphEdge } from "./types";

/** An edge's place among all the edges between the same two nodes. */
export type EdgeRoute = { index: number; count: number };

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Numbers the edges of each pair of nodes, whichever way they point. The order only depends on the
 * edges themselves, so an edge keeps its route however the data arrives.
 */
export function edgeRoutes(edges: GraphEdge[]): Map<string, EdgeRoute> {
  const pairs = new Map<string, GraphEdge[]>();
  for (const e of edges) {
    const key = e.source < e.target ? `${e.source}|${e.target}` : `${e.target}|${e.source}`;
    const pair = pairs.get(key);
    if (pair) pair.push(e);
    else pairs.set(key, [e]);
  }
  const routes = new Map<string, EdgeRoute>();
  for (const pair of pairs.values()) {
    pair.sort(
      (a, b) =>
        compare(a.type, b.type) ||
        Number(b.source < b.target) - Number(a.source < a.target) ||
        compare(a.id, b.id),
    );
    pair.forEach((e, index) => routes.set(e.id, { index, count: pair.length }));
  }
  return routes;
}

/**
 * SVG path and label point for a curve whose middle is moved `offset` px along a screen axis.
 * A screen axis, not the line's normal: the normal flips with the direction of the edge, which
 * would draw two opposite edges on top of each other.
 */
export function offsetPath(
  ends: { sourceX: number; sourceY: number; targetX: number; targetY: number },
  offset: number,
  axis: "x" | "y",
): { path: string; labelX: number; labelY: number } {
  const { sourceX, sourceY, targetX, targetY } = ends;
  const dx = axis === "x" ? offset : 0;
  const dy = axis === "y" ? offset : 0;
  const middleX = (sourceX + targetX) / 2;
  const middleY = (sourceY + targetY) / 2;
  // The middle of a quadratic curve is halfway between the straight line and its control point.
  const control = `${middleX + 2 * dx},${middleY + 2 * dy}`;
  return {
    path: `M ${sourceX},${sourceY} Q ${control} ${targetX},${targetY}`,
    labelX: middleX + dx,
    labelY: middleY + dy,
  };
}
