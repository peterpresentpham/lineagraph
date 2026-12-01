import { describe, expect, it } from "vitest";
import { kinshipNote } from "./relation-notes";
import type { NodeRef, RelationResult } from "./types";

const ref = (kind: NodeRef["kind"], name: string) => ({ id: name, slug: name, kind, name });
const person = ref("person", "a") as NodeRef;
const other = ref("person", "b") as NodeRef;
const polity = ref("polity", "c") as NodeRef;
const kinship: RelationResult["kinship"] = {
  sentence: "a là cha của b",
  aIs: "cha",
  bIs: "con",
  note: null,
  line: null,
  ancestor: null,
};

describe("kinshipNote", () => {
  it("explains a missing term between two people", () => {
    const pair = { a: person, b: other, kinship: null };
    expect(kinshipNote(pair, true)).toMatch(/^Không có tên gọi không có nghĩa/);
    expect(kinshipNote(pair, true)).not.toContain("tranh cãi");
    expect(kinshipNote(pair, false)).toMatch(/^Không có tên gọi .* chưa bật tuỳ chọn đó\.$/);
  });

  it("says nothing when there is a term or a polity", () => {
    expect(kinshipNote({ a: person, b: other, kinship }, false)).toBeNull();
    expect(kinshipNote({ a: person, b: polity, kinship: null }, false)).toBeNull();
    expect(kinshipNote({ a: polity, b: person, kinship: null }, false)).toBeNull();
  });
});
