import type { GraphEdge } from "./types";

type RootKind = "person" | "polity";

/**
 * Whether a graph includes office-holding links. `manual` is the viewer's choice for this centre
 * (undefined = let the server decide); `applied` is what the server used for the graph on screen.
 * `showAll` only matters around a polity and is never sent to the API: draw every office line
 * that was loaded, or just those that keep the graph in one piece (undefined = not decided yet).
 */
export type TenureState = {
  manual: boolean | undefined;
  applied: boolean;
  showAll: boolean | undefined;
};

export type TenureAction =
  | { type: "root-changed" }
  | { type: "choose"; rootKind: RootKind; value: boolean }
  | { type: "loaded"; includeTenures: boolean | undefined; tenureCount: number };

// A polity with more office lines than this (a dynasty) would open as a fan of lines.
const MAX_OPEN_TENURES = 8;

export const initialTenureState: TenureState = {
  manual: undefined,
  applied: true,
  showAll: undefined,
};

export function tenureReducer(state: TenureState, action: TenureAction): TenureState {
  switch (action.type) {
    case "root-changed":
      return { ...state, manual: undefined, showAll: undefined };
    case "choose":
      return action.rootKind === "person"
        ? { ...state, manual: action.value }
        : { ...state, showAll: action.value };
    case "loaded":
      return {
        ...state,
        // An older API does not say, and always followed offices.
        applied: action.includeTenures ?? true,
        // Decided once per centre, so a reload does not undo the viewer's choice.
        showAll: state.showAll ?? action.tenureCount <= MAX_OPEN_TENURES,
      };
  }
}

/** What to ask for when loading a graph; undefined leaves it to the server. */
export const tenuresForLoad = (state: TenureState): boolean | undefined => state.manual;

/** What to ask for when expanding: the same rule as the graph on screen. */
export const tenuresForExpand = (state: TenureState): boolean => state.applied;

/** Guards async expansion: one at a time, and only for the graph it started from. */
export function createExpansionGuard() {
  let version = 0;
  let ready = false;
  let running = false;
  return {
    /** A load started: a new version, not ready until that load succeeds. */
    graphChanged() {
      version += 1;
      ready = false;
    },
    /** The current load succeeded. */
    graphReady() {
      ready = true;
    },
    /** The version to check later, or null while loading or while another expansion runs. */
    start(): number | null {
      if (!ready || running) return null;
      running = true;
      return version;
    },
    isCurrent(started: number): boolean {
      return started === version;
    },
    finish() {
      running = false;
    },
  };
}

/** What is drawn: every node in `nodeIds` can be reached from the centre through `edges`. */
export type VisibleGraph = { nodeIds: Set<string>; edges: GraphEdge[] };

/** Each node's neighbours, whichever way the edges point. */
function neighboursOf(edges: GraphEdge[]): Map<string, string[]> {
  const neighbours = new Map<string, string[]>();
  const add = (from: string, to: string) => {
    const list = neighbours.get(from);
    if (list) list.push(to);
    else neighbours.set(from, [to]);
  };
  for (const e of edges) {
    add(e.source, e.target);
    add(e.target, e.source);
  }
  return neighbours;
}

/** How many steps each reachable node is from the centre (the centre itself is always in). */
function distancesFrom(rootId: string, edges: GraphEdge[]): Map<string, number> {
  const neighbours = neighboursOf(edges);
  const distances = new Map([[rootId, 0]]);
  // A Map can be extended while it is iterated, which makes it the queue of this search.
  for (const [id, distance] of distances) {
    for (const other of neighbours.get(id) ?? []) {
      if (!distances.has(other)) distances.set(other, distance + 1);
    }
  }
  return distances;
}

/** The nodes joined to the centre, whichever way the edges point. */
export function reachableNodes(rootId: string, edges: GraphEdge[]): Set<string> {
  return new Set(distancesFrom(rootId, edges).keys());
}

/**
 * The ids of the office lines needed to hold the graph together: those that join groups of nodes
 * the other lines leave apart. Lines to the centre come first, then the most important ones.
 */
export function essentialTenures(rootId: string, edges: GraphEdge[]): Set<string> {
  const parent = new Map<string, string>();
  const groupOf = (id: string): string => {
    let top = id;
    for (let next = parent.get(top); next !== undefined; next = parent.get(top)) top = next;
    return top;
  };
  /** Merges the groups of both ends; false when they already were one group. */
  const join = (e: GraphEdge): boolean => {
    const [a, b] = [groupOf(e.source), groupOf(e.target)];
    if (a === b) return false;
    parent.set(a, b);
    return true;
  };

  for (const e of edges) if (e.type !== "tenure") join(e);
  const touchesRoot = (e: GraphEdge) => e.source === rootId || e.target === rootId;
  const tenures = edges
    .filter((e) => e.type === "tenure")
    .sort(
      (a, b) =>
        Number(touchesRoot(b)) - Number(touchesRoot(a)) ||
        (b.importance ?? 3) - (a.importance ?? 3) ||
        (a.id < b.id ? -1 : 1),
    );
  return new Set(tenures.filter(join).map((e) => e.id));
}

/** What to draw of the loaded graph, so that no box is ever left without a line to the centre. */
export function visibleGraph({
  rootId,
  rootKind,
  nodeIds,
  edges,
  hiddenTypes,
  showAllTenures,
}: {
  rootId: string;
  rootKind: RootKind;
  nodeIds: Iterable<string>;
  edges: GraphEdge[];
  hiddenTypes: ReadonlySet<string>;
  showAllTenures: boolean;
}): VisibleGraph {
  const loaded = new Set(nodeIds);
  let shown = edges.filter(
    (e) =>
      (e.type === "tenure" || !hiddenTypes.has(e.type)) &&
      loaded.has(e.source) &&
      loaded.has(e.target),
  );
  if (rootKind === "polity" && !showAllTenures) {
    // After the type filter: hiding a type may leave more groups for offices to join.
    const essential = essentialTenures(rootId, shown);
    shown = shown.filter((e) => e.type !== "tenure" || essential.has(e.id));
  }
  const reachable = reachableNodes(rootId, shown);
  return {
    nodeIds: reachable,
    edges: shown.filter((e) => reachable.has(e.source) && reachable.has(e.target)),
  };
}

/** The visible node to expand next: the closest to the centre that still hides neighbours. */
export function nextToExpand(
  rootId: string,
  visible: VisibleGraph,
  hidden: Record<string, number>,
): string | undefined {
  return [...distancesFrom(rootId, visible.edges)]
    .filter(([id]) => visible.nodeIds.has(id) && (hidden[id] ?? 0) > 0)
    .sort(([a, stepsA], [b, stepsB]) => stepsA - stepsB || (a < b ? -1 : 1))[0]?.[0];
}

/** Explains a load that seems to have done nothing because the filters hide all of it. */
export function loadMoreMessage(
  addedIds: string[],
  visibleIds: ReadonlySet<string>,
): string | null {
  if (addedIds.length === 0 || addedIds.some((id) => visibleIds.has(id))) return null;
  return "Đã tải thêm, nhưng bộ lọc đang ẩn các ô mới.";
}
