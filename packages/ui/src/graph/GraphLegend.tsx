import { categoryColor, edgeDash } from "./shared";
import type { GraphEdge } from "./types";

type Sample = Pick<GraphEdge, "type" | "category" | "symmetric" | "disputed">;

// Drawn with the graph's own edgeDash and categoryColor, so the legend cannot drift from it.
const lines: { label: string; sample: Sample }[] = [
  {
    label: "Cha/mẹ → con",
    sample: { type: "parent_of", category: "family", symmetric: false, disputed: false },
  },
  {
    label: "Vợ chồng",
    sample: { type: "spouse_of", category: "family", symmetric: true, disputed: false },
  },
  {
    label: "Anh chị em",
    sample: { type: "sibling_of", category: "family", symmetric: true, disputed: false },
  },
  {
    label: "Kế vị, sáng lập, chức vụ và quan hệ có hướng khác",
    sample: { type: "successor_of", category: "politics", symmetric: false, disputed: false },
  },
  {
    label: "Quan hệ hai chiều khác (ví dụ đồng minh)",
    sample: { type: "ally_of", category: "politics", symmetric: true, disputed: false },
  },
  {
    label: "Còn tranh cãi",
    sample: { type: "successor_of", category: "politics", symmetric: false, disputed: true },
  },
];

const categories = [
  { code: "family", label: "Gia đình" },
  { code: "politics", label: "Chính trị" },
  { code: "personal", label: "Cá nhân" },
  { code: "other", label: "Khác" },
];

/** How to read the graph: line styles, colours, arrows, importance and vertical position. */
export function GraphLegend() {
  return (
    <details className="bg-card mb-3 rounded-2xl border px-4 py-3 text-sm">
      <summary className="cursor-pointer font-medium">Chú giải</summary>
      <div className="mt-3 space-y-3">
        <ul className="grid gap-2 sm:grid-cols-2">
          {lines.map(({ label, sample }) => (
            <li key={label} className="flex items-center gap-3">
              <svg width="48" height="8" className="shrink-0" aria-hidden>
                <line
                  x1="0"
                  y1="4"
                  x2="48"
                  y2="4"
                  strokeWidth="2"
                  strokeDasharray={edgeDash(sample)}
                  style={{ stroke: categoryColor[sample.category] }}
                />
              </svg>
              {label}
            </li>
          ))}
        </ul>
        <p className="text-muted-foreground">
          Vợ chồng và quan hệ hai chiều khác có cùng kiểu nét; màu giúp phân biệt hai loại này.
        </p>
        <ul className="flex flex-wrap gap-x-4 gap-y-2" aria-label="Màu theo nhóm quan hệ">
          {categories.map(({ code, label }) => (
            <li key={code} className="flex items-center gap-2">
              <span
                className="size-3 rounded-full"
                style={{ background: categoryColor[code] }}
                aria-hidden
              />
              {label}
            </li>
          ))}
        </ul>
        <p>
          Mũi tên đi theo câu mô tả quan hệ, từ đối tượng thứ nhất tới đối tượng thứ hai. Ví dụ: A →
          B (là cha/mẹ của) nghĩa là A là cha/mẹ của B.
        </p>
        <p>
          Mức 5 là quan hệ cốt lõi, mức 1 là quan hệ rất phụ. Bấm “Tải thêm” để xem các mức thấp
          hơn.
        </p>
        <p>
          <strong>Vị trí trên/dưới trong sơ đồ này không phải là thế hệ.</strong>
        </p>
      </div>
    </details>
  );
}
