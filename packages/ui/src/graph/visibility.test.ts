import { describe, expect, it } from "vitest";
import {
  createExpansionGuard,
  initialTenureState,
  loadMoreMessage,
  nextToExpand,
  tenureReducer,
  tenuresForExpand,
  tenuresForLoad,
  visibleGraph,
  type TenureAction,
} from "./visibility";
import { filterTypes } from "./shared";
import type { GraphEdge } from "./types";

const edge = (
  id: string,
  type: string,
  source: string,
  target: string,
  importance?: number,
): GraphEdge => ({
  id,
  source,
  target,
  type,
  typeLabel: type,
  category: "other",
  symmetric: false,
  text: null,
  disputed: false,
  importance,
});
const hide = (...types: string[]) => new Set(types);
const ids = (edges: GraphEdge[]) => edges.map((e) => e.id).sort();

const reduce = (...actions: TenureAction[]) => actions.reduce(tenureReducer, initialTenureState);

describe("office state", () => {
  it("sends only the manual choice on reload and the applied value on expand", () => {
    const loaded: TenureAction = { type: "loaded", includeTenures: true, tenureCount: 0 };
    const choose: TenureAction = { type: "choose", rootKind: "person", value: false };
    const opened = reduce(loaded);
    expect([tenuresForLoad(opened), tenuresForExpand(opened)]).toEqual([undefined, true]);
    const chosen = reduce(loaded, choose);
    expect([tenuresForLoad(chosen), tenuresForExpand(chosen)]).toEqual([false, true]);
    const reloaded = reduce(loaded, choose, { ...loaded, includeTenures: false });
    expect([tenuresForLoad(reloaded), tenuresForExpand(reloaded)]).toEqual([false, false]);
  });

  it("resets the manual choice on every root change", () => {
    const state = reduce(
      { type: "choose", rootKind: "person", value: false },
      { type: "root-changed" },
      { type: "loaded", includeTenures: true, tenureCount: 0 },
    );
    expect(tenuresForLoad(state)).toBeUndefined();
  });

  it("treats a missing server value as tenures on", () => {
    const state = reduce(
      { type: "loaded", includeTenures: false, tenureCount: 0 },
      { type: "loaded", includeTenures: undefined, tenureCount: 0 },
    );
    expect(tenuresForExpand(state)).toBe(true);
  });

  it("sets the polity default once per root", () => {
    const loaded = (tenureCount: number): TenureAction => ({
      type: "loaded",
      includeTenures: true,
      tenureCount,
    });
    expect(reduce(loaded(8)).showAll).toBe(true);
    expect(reduce(loaded(9)).showAll).toBe(false);
    expect(reduce(loaded(8), loaded(9)).showAll).toBe(true);
    expect(reduce(loaded(9), loaded(8)).showAll).toBe(false);
    expect(reduce(loaded(8), { type: "root-changed" }, loaded(9)).showAll).toBe(false);
    const chosen = reduce(loaded(9), { type: "choose", rootKind: "polity", value: true });
    expect(chosen.showAll).toBe(true);
    expect(tenuresForLoad(chosen)).toBeUndefined();
    expect(tenureReducer(chosen, loaded(9)).showAll).toBe(true);
  });
});

describe("createExpansionGuard", () => {
  it("accepts only the current graph version and one expansion", () => {
    const guard = createExpansionGuard();
    guard.graphReady();
    const first = guard.start();
    expect(first).not.toBeNull();
    expect(guard.start()).toBeNull();
    expect(guard.isCurrent(first!)).toBe(true);

    guard.graphChanged();
    expect(guard.isCurrent(first!)).toBe(false);
    guard.graphReady();
    expect(guard.start()).toBeNull();
    guard.finish();
    const second = guard.start();
    expect(second).not.toBeNull();
    expect(guard.isCurrent(second!)).toBe(true);
  });

  it("does not start while a graph is loading", () => {
    const guard = createExpansionGuard();
    expect(guard.start()).toBeNull();
    guard.graphReady();
    expect(guard.start()).not.toBeNull();
    guard.finish();
    guard.graphChanged();
    expect(guard.start()).toBeNull();
    guard.graphReady();
    const version = guard.start();
    expect(version).not.toBeNull();
    expect(guard.isCurrent(version!)).toBe(true);
  });
});

describe("visibleGraph", () => {
  // A polity with three office-holders: A and B are linked by succession, C stands alone.
  const polity = {
    rootId: "P",
    rootKind: "polity" as const,
    nodeIds: ["P", "A", "B", "C"],
    edges: [
      edge("t-a", "tenure", "A", "P"),
      edge("t-b", "tenure", "B", "P"),
      edge("t-c", "tenure", "C", "P"),
      edge("s-ab", "successor_of", "B", "A"),
    ],
    hiddenTypes: hide(),
    showAllTenures: false,
  };

  it("keeps exactly the offices needed to reach a polity", () => {
    const visible = visibleGraph(polity);
    expect(ids(visible.edges)).toEqual(["s-ab", "t-a", "t-c"]);
    expect([...visible.nodeIds].sort()).toEqual(["A", "B", "C", "P"]);
    const reversed = visibleGraph({
      ...polity,
      nodeIds: [...polity.nodeIds].reverse(),
      edges: [...polity.edges].reverse(),
    });
    expect(ids(reversed.edges)).toEqual(ids(visible.edges));
    expect([...reversed.nodeIds].sort()).toEqual([...visible.nodeIds].sort());
  });

  it("recomputes offices after a type is hidden", () => {
    const visible = visibleGraph({ ...polity, hiddenTypes: hide("successor_of") });
    expect(ids(visible.edges)).toEqual(["t-a", "t-b", "t-c"]);
    expect(visible.nodeIds.size).toBe(4);
  });

  it("drops every node without a visible path to the root", () => {
    const visible = visibleGraph({
      rootId: "R",
      rootKind: "person",
      nodeIds: ["R", "A", "S"],
      edges: [edge("s", "successor_of", "A", "R"), edge("m", "spouse_of", "A", "S")],
      hiddenTypes: hide("successor_of"),
      showAllTenures: false,
    });
    expect([...visible.nodeIds]).toEqual(["R"]);
    expect(visible.edges).toEqual([]);
  });

  it("keeps all loaded offices for a person or when the polity switch is on", () => {
    for (const choice of [{ showAllTenures: true }, { rootId: "A", rootKind: "person" as const }]) {
      // The chips never hide offices, whatever the set says.
      const visible = visibleGraph({ ...polity, ...choice, hiddenTypes: hide("tenure") });
      expect(ids(visible.edges)).toEqual(["s-ab", "t-a", "t-b", "t-c"]);
      expect(visible.nodeIds.size).toBe(4);
    }
  });
});

describe("load more", () => {
  it("never expands around a hidden node", () => {
    const input = {
      rootId: "R",
      rootKind: "person" as const,
      nodeIds: ["R", "A", "B"],
      edges: [edge("s", "successor_of", "A", "R"), edge("p", "parent_of", "R", "B")],
      hiddenTypes: hide("successor_of"),
      showAllTenures: false,
    };
    expect(nextToExpand("R", visibleGraph(input), { A: 10, B: 1 })).toBe("B");
    expect(nextToExpand("R", visibleGraph(input), { A: 10 })).toBeUndefined();
    // With both visible at the same distance, the smaller id wins.
    const all = visibleGraph({ ...input, hiddenTypes: hide() });
    expect(nextToExpand("R", all, { B: 10, A: 1 })).toBe("A");
  });

  it("reports when filters hide every new node", () => {
    expect(loadMoreMessage(["A", "B"], new Set(["R"]))).toContain("bộ lọc đang ẩn");
    expect(loadMoreMessage(["A", "B"], new Set(["R", "B"]))).toBeNull();
    expect(loadMoreMessage([], new Set(["R"]))).toBeNull();
  });
});

describe("filterTypes", () => {
  it("keeps a chip for the only type when it is hidden", () => {
    const edges = [edge("1", "successor_of", "A", "B"), edge("2", "successor_of", "B", "C")];
    const chip = { type: "successor_of", label: "successor_of" };
    expect(filterTypes(edges, hide("successor_of"))).toEqual([chip]);
    expect(filterTypes(edges, hide())).toEqual([]);
    const withOffice = [...edges, edge("3", "tenure", "A", "P")];
    expect(filterTypes(withOffice, hide("tenure"))).toEqual([]);
    expect(filterTypes(withOffice, hide("successor_of"))).toEqual([chip]);
  });
});
