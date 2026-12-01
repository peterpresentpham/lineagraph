import { describe, expect, it } from "vitest";
import { edgeDetailRows } from "./edge-details";
import type { DateLabel, GraphEdge } from "./types";

const year = (value: number): DateLabel => ({
  year: value,
  month: null,
  day: null,
  approximate: false,
  label: String(value),
});

const edge = (extra: Partial<GraphEdge> = {}): GraphEdge => ({
  id: "e",
  source: "a",
  target: "b",
  type: "parent_of",
  typeLabel: "Là cha của",
  category: "family",
  symmetric: false,
  text: null,
  disputed: false,
  ...extra,
});

describe("edgeDetailRows", () => {
  it("lists available details in order", () => {
    const rows = edgeDetailRows(
      edge({
        text: "nuôi",
        start: year(1500),
        end: year(1510),
        note: "Một ghi chú",
        disputed: true,
        disputeNote: "Hai nguồn ghi khác nhau",
        confidence: 2,
      }),
    );
    expect(rows).toEqual([
      { label: "Chi tiết", value: "nuôi" },
      { label: "Thời gian", value: "1500 – 1510" },
      { label: "Ghi chú", value: "Một ghi chú" },
      { label: "Tranh cãi", value: "Hai nguồn ghi khác nhau" },
      { label: "Độ chắc chắn", value: "ít chắc chắn" },
    ]);
  });

  it("omits missing fields", () => {
    expect(edgeDetailRows(edge())).toEqual([]);
  });

  it("shows one date and a default dispute note", () => {
    expect(edgeDetailRows(edge({ end: year(1510), disputed: true }))).toEqual([
      { label: "Thời gian", value: "? – 1510" },
      { label: "Tranh cãi", value: "Các nguồn không thống nhất." },
    ]);
    expect(edgeDetailRows(edge({ disputeNote: "Không dùng" }))).toEqual([]);
  });
});
