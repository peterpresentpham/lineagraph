import { describe, expect, it } from "vitest";
import type { FamilyTreeData } from "@lineagraph/ui/graph";
import {
  TreeRequestError,
  createLatestGuard,
  familyList,
  generationLabel,
  treeErrorMessage,
} from "./family-tree";

type Edge = FamilyTreeData["edges"][number];

const person = (id: string, generation: number): FamilyTreeData["people"][number] => ({
  id,
  slug: id,
  kind: "person",
  name: id,
  sex: null,
  birth: null,
  death: null,
  offices: [],
  generation,
  hasMoreRelatives: false,
});
const edge = (type: string, source: string, target: string, extra: Partial<Edge> = {}): Edge => ({
  id: `${type}:${source}:${target}:${extra.variant ?? ""}`,
  source,
  target,
  type,
  typeLabel: type,
  category: "family",
  symmetric: type === "spouse_of",
  text: null,
  disputed: false,
  variant: null,
  ...extra,
});
const tree = (people: FamilyTreeData["people"], edges: Edge[]): FamilyTreeData => ({
  rootId: people[0]!.id,
  people,
  edges,
  couples: [],
  truncated: false,
});

describe("the family tree as text", () => {
  it("labels generations", () => {
    expect([0, -2, 2].map(generationLabel)).toEqual([
      "Cùng đời với trung tâm",
      "2 đời trên",
      "2 đời dưới",
    ]);
  });

  it("lists every generation with parents and spouses", () => {
    const list = familyList(
      tree(
        [
          person("R", 0),
          person("W", 0),
          person("C", 1),
          ...["A", "B", "S"].map((id) => person(id, -1)),
        ],
        [
          edge("spouse_of", "W", "R", { disputed: true }),
          edge("parent_of", "A", "R", { variant: "adoptive", disputed: true }),
          edge("parent_of", "B", "R"),
          edge("parent_of", "B", "R", { variant: "biological", disputed: true }),
          edge("parent_of", "S", "R", { variant: "step" }),
          edge("parent_of", "R", "C"),
          edge("parent_of", "W", "C", { disputed: true }),
        ],
      ),
    );
    expect(list.map((g) => [g.label, g.people.map((p) => p.person.id).join()])).toEqual([
      ["1 đời trên", "A,B,S"],
      ["Cùng đời với trung tâm", "R,W"],
      ["1 đời dưới", "C"],
    ]);
    const byId = new Map(list.flatMap((g) => g.people).map((p) => [p.person.id, p]));
    expect(byId.get("R")).toMatchObject({
      parents: ["A (nuôi) (còn tranh cãi)", "B", "S (kế)"],
      spouses: ["W (còn tranh cãi)"],
    });
    expect(byId.get("C")!.parents).toEqual(["R", "W (còn tranh cãi)"]);
    // A and B share a child, but nothing says they were married.
    expect(byId.get("A")!.spouses).toEqual([]);
  });
});

describe("loading a family tree", () => {
  it("explains each kind of failure", () => {
    expect(treeErrorMessage(new TreeRequestError(409))).toBe(
      "Dữ liệu cha mẹ – con của gia đình này bị lặp vòng, nên chưa dựng được cây.",
    );
    expect(treeErrorMessage(new TreeRequestError(404))).toBe("Không tìm thấy nhân vật này.");
    const other = "Không tải được cây gia phả. Bạn hãy thử lại sau.";
    expect(treeErrorMessage(new TreeRequestError(500))).toBe(other);
    expect(treeErrorMessage(new TypeError())).toBe(other);
  });

  it("keeps only the latest request", () => {
    const guard = createLatestGuard();
    const isFirstCurrent = guard.start();
    expect(isFirstCurrent()).toBe(true);
    const isSecondCurrent = guard.start();
    expect(isSecondCurrent()).toBe(true);
    expect(isFirstCurrent()).toBe(false);
    expect(isSecondCurrent()).toBe(true);
  });
});
