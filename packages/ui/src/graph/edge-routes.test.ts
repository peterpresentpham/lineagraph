import { describe, expect, it } from "vitest";
import { edgeRoutes, offsetPath } from "./edge-routes";
import type { GraphEdge } from "./types";

const edge = (type: string, source: string, target: string): GraphEdge => ({
  id: `${type}:${source}:${target}`,
  source,
  target,
  type,
  typeLabel: type,
  category: "family",
  symmetric: false,
  text: null,
  disputed: false,
});

/** The middle of a quadratic curve, worked out from its SVG path. */
function middleOf(path: string) {
  const [x0, y0, cx, cy, x1, y1] = path.match(/-?[\d.]+/g)!.map(Number) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  return { x: (x0 + 2 * cx + x1) / 4, y: (y0 + 2 * cy + y1) / 4 };
}

describe("edgeRoutes", () => {
  it("gives every relation of a pair a stable index regardless of direction", () => {
    const edges = [
      edge("parent_of", "A", "B"),
      edge("successor_of", "A", "B"),
      edge("successor_of", "B", "A"),
    ];
    for (const input of [edges, [...edges].reverse()]) {
      const routes = edgeRoutes([...input, edge("parent_of", "B", "C")]);
      expect(edges.map((e) => routes.get(e.id))).toEqual([
        { index: 0, count: 3 },
        { index: 1, count: 3 },
        { index: 2, count: 3 },
      ]);
      expect(routes.get("parent_of:B:C")).toEqual({ index: 0, count: 1 });
    }
  });
});

describe("offsetPath", () => {
  it("offsets opposite same-row edges to different sides", () => {
    const ends = { sourceX: 0, sourceY: 100, targetX: 300, targetY: 100 };
    const swapped = { sourceX: 300, sourceY: 100, targetX: 0, targetY: 100 };
    for (const e of [ends, swapped]) {
      expect(middleOf(offsetPath(e, 24, "y").path).y).toBe(124);
      expect(middleOf(offsetPath(e, -24, "y").path).y).toBe(76);
    }
  });

  it("separates extra curves and labels on the x axis", () => {
    for (const targetX of [-200, 0, 200]) {
      for (const offset of [-48, 48]) {
        const ends = { sourceX: 0, sourceY: 0, targetX, targetY: 160 };
        const { path, labelX, labelY } = offsetPath(ends, offset, "x");
        expect(middleOf(path)).toEqual({ x: targetX / 2 + offset, y: 80 });
        expect({ x: labelX, y: labelY }).toEqual(middleOf(path));
      }
    }
  });
});
