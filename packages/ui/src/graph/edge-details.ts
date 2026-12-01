import type { GraphEdge } from "./types";

export type EdgeDetailRow = { label: string; value: string };

// Same wording as confidenceLabels in apps/web/lib/labels.ts, which this package cannot import.
const confidenceLabels: Record<number, string> = {
  1: "phỏng đoán",
  2: "ít chắc chắn",
  3: "có thể tin",
  4: "khá chắc chắn",
  5: "được ghi nhận rõ",
};

/** What is known about a relationship, in display order; anything missing is left out. */
export function edgeDetailRows(edge: GraphEdge): EdgeDetailRow[] {
  const rows: [string, string | null | undefined][] = [
    ["Chi tiết", edge.text],
    [
      "Thời gian",
      edge.start || edge.end ? `${edge.start?.label ?? "?"} – ${edge.end?.label ?? "?"}` : null,
    ],
    ["Ghi chú", edge.note],
    ["Tranh cãi", edge.disputed ? edge.disputeNote || "Các nguồn không thống nhất." : null],
    ["Độ chắc chắn", edge.confidence ? confidenceLabels[edge.confidence] : null],
  ];
  return rows.flatMap(([label, value]) => (value ? [{ label, value }] : []));
}
