import type { RelationResult } from "./types";

/** Why two people have no kinship term; null when there is one, or when either is a polity. */
export function kinshipNote(
  { a, b, kinship }: Pick<RelationResult, "a" | "b" | "kinship">,
  includeDisputed: boolean,
): string | null {
  if (kinship || a.kind !== "person" || b.kind !== "person") return null;
  const note =
    "Không có tên gọi không có nghĩa là hai người không phải họ hàng. Phần này chỉ xét quan hệ giữa con và cha mẹ ruột hoặc nuôi, không xét cha/mẹ kế.";
  if (includeDisputed) return note;
  return `${note} Quan hệ còn tranh cãi cũng không được xét vì bạn chưa bật tuỳ chọn đó.`;
}
