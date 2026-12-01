// The family tree around one person: who is in it, on which generation, and which parents go
// together. Like egograph.ts, it knows nothing about SQL: the caller supplies `fetchRelations`.

export type FamilyRelation = {
  id: string;
  type: "parent_of" | "spouse_of";
  /** The parent, for parent_of. */
  fromId: string;
  toId: string;
  variant: string | null;
  disputed: boolean;
};

/** Two parents and the children they have together; `married` only if spouse_of says so. */
export type FamilyCouple = {
  parentIds: [string, string];
  variant: "biological" | "adoptive";
  childIds: string[];
  married: boolean;
};

export type FamilyTree = {
  people: { id: string; generation: number; hasMoreRelatives: boolean }[];
  relations: FamilyRelation[];
  couples: FamilyCouple[];
  /** People were left out because of `limit` (not because the generations ended). */
  truncated: boolean;
};

export type FamilyTreeOptions = {
  rootId: string;
  up: number;
  down: number;
  /** Maximum number of people, the root included. */
  limit: number;
  /** Every relation touching any of these people, already filtered (deleted, disputed). */
  fetchRelations: (ids: string[]) => Promise<FamilyRelation[]>;
};

/** Undisputed parent links form a loop, so no order of generations is possible. */
export class FamilyTreeCycleError extends Error {}

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const byId = (a: FamilyRelation, b: FamilyRelation) => compare(a.id, b.id);
const certainFirst = (a: FamilyRelation, b: FamilyRelation) =>
  Number(a.disputed) - Number(b.disputed) || byId(a, b);

/** As for kinship terms, a parent whose kind is not recorded counts as a biological one. */
const kindOf = (r: FamilyRelation) =>
  r.variant === "step" || r.variant === "adoptive" ? r.variant : "biological";
const isStep = (r: FamilyRelation) => r.type === "parent_of" && kindOf(r) === "step";
/** A biological or adoptive parent link: the only kind that makes a line of descent. */
const isDescent = (r: FamilyRelation) => r.type === "parent_of" && kindOf(r) !== "step";

/** Fetches the relations of each person at most once, and keeps them all. */
function relationStore(fetchRelations: FamilyTreeOptions["fetchRelations"]) {
  const asked = new Set<string>();
  const all = new Map<string, FamilyRelation>();
  const touching = new Map<string, FamilyRelation[]>();
  return {
    all,
    async load(ids: Iterable<string>) {
      const missing = [...new Set(ids)].filter((id) => !asked.has(id));
      if (missing.length === 0) return;
      for (const id of missing) asked.add(id);
      for (const r of await fetchRelations(missing)) {
        if (all.has(r.id)) continue;
        all.set(r.id, r);
        for (const id of [r.fromId, r.toId]) touching.set(id, [...(touching.get(id) ?? []), r]);
      }
    },
    /** Complete only for people who were loaded. */
    of: (id: string) => [...(touching.get(id) ?? [])].sort(certainFirst),
  };
}

type Store = ReturnType<typeof relationStore>;

/**
 * Chooses people tier by tier, the closest generations first. People of the line (ancestors,
 * descendants, siblings of the root) are walked through; those added beside them (spouses, other
 * parents, step relatives) are not. Nobody is added before the person who links them to the root.
 */
async function selectPeople(
  { rootId, up, down, limit }: FamilyTreeOptions,
  store: Store,
): Promise<{ ids: string[]; truncated: boolean }> {
  const included = new Set([rootId]);
  // A person can have several roles (a sibling who is also a descendant), each walked on its own.
  const upDistance = new Map([[rootId, 0]]);
  const downDistance = new Map([[rootId, 0]]);
  const siblings = new Set<string>();
  let truncated = false;

  const add = (id: string) => {
    if (included.has(id)) return true;
    // Once someone is left out, nobody further away may take a place.
    if (truncated || included.size >= limit) {
      truncated = true;
      return false;
    }
    included.add(id);
    return true;
  };
  const parentsOf = (id: string) =>
    store.of(id).flatMap((r) => (isDescent(r) && r.toId === id ? [r.fromId] : []));
  const childrenOf = (id: string) =>
    store.of(id).flatMap((r) => (isDescent(r) && r.fromId === id ? [r.toId] : []));
  /** One more generation in one direction: the people reached for the first time that way. */
  const walk = async (
    frontier: string[],
    distances: Map<string, number>,
    tier: number,
    next: (id: string) => string[],
  ) => {
    await store.load(frontier);
    const reached: string[] = [];
    for (const id of frontier.flatMap(next)) {
      if (distances.has(id) || !add(id)) continue;
      distances.set(id, tier);
      reached.push(id);
    }
    return reached;
  };
  const isLine = (id: string) => upDistance.has(id) || downDistance.has(id) || siblings.has(id);
  /** How many generations below the root, once per role. */
  const stepsOf = (id: string) => {
    const steps: number[] = siblings.has(id) ? [0] : [];
    const above = upDistance.get(id);
    const below = downDistance.get(id);
    if (above !== undefined) steps.push(-above);
    if (below !== undefined) steps.push(below);
    return steps;
  };

  let ancestors = [rootId];
  let descendants = [rootId];
  for (let tier = 0; tier <= Math.max(up, down) && !truncated; tier++) {
    let line = [rootId];
    if (tier > 0) {
      ancestors = tier <= up ? await walk(ancestors, upDistance, tier, parentsOf) : [];
      const newSiblings: string[] = [];
      if (tier === 1) {
        await store.load(ancestors);
        for (const id of ancestors.flatMap(childrenOf)) {
          if (id === rootId || siblings.has(id) || !add(id)) continue;
          siblings.add(id);
          newSiblings.push(id);
        }
      }
      descendants = tier <= down ? await walk(descendants, downDistance, tier, childrenOf) : [];
      line = [...new Set([...ancestors, ...newSiblings, ...descendants])];
    }
    if (truncated) break;

    await store.load(line);
    for (const id of line) {
      for (const r of store.of(id)) {
        if (r.type === "spouse_of") add(r.fromId === id ? r.toId : r.fromId);
      }
    }
    for (const id of line) {
      const parents = parentsOf(id);
      if (parents.some(isLine)) parents.forEach(add);
    }
    for (const id of line) {
      const steps = stepsOf(id);
      for (const r of store.of(id).filter(isStep)) {
        if (r.toId === id && steps.some((s) => s - 1 >= -up)) add(r.fromId);
        if (r.fromId === id && steps.some((s) => s + 1 <= down)) add(r.toId);
      }
    }
  }
  return { ids: [...included], truncated };
}

/** Whether `to` is below `from`, through one link or more. */
function reaches(from: string, to: string, below: Map<string, Set<string>>): boolean {
  const seen = new Set<string>();
  const stack = [...(below.get(from) ?? [])];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (id === to) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    stack.push(...(below.get(id) ?? []));
  }
  return false;
}

function link(below: Map<string, Set<string>>, upper: string, lower: string) {
  below.set(upper, (below.get(upper) ?? new Set()).add(lower));
}

/**
 * The parent links that force the child below the parent. A disputed one counts only when the
 * child has no certain parent and it closes no loop: which people are in the tree depends on the
 * options, so a disputed link must never be able to make the whole tree fail.
 */
function decidingLinks(relations: FamilyRelation[]): FamilyRelation[] {
  const below = new Map<string, Set<string>>();
  const descent = relations.filter(isDescent).sort(certainFirst);
  const certain = descent.filter((r) => !r.disputed);
  for (const r of certain) {
    if (r.fromId === r.toId || reaches(r.toId, r.fromId, below)) {
      throw new FamilyTreeCycleError("Parent links form a cycle");
    }
    link(below, r.fromId, r.toId);
  }
  const hasCertainParent = new Set(certain.map((r) => r.toId));
  const deciding = [...certain];
  for (const r of descent) {
    if (!r.disputed || hasCertainParent.has(r.toId) || r.fromId === r.toId) continue;
    if (reaches(r.toId, r.fromId, below)) continue;
    link(below, r.fromId, r.toId);
    deciding.push(r);
  }
  return deciding;
}

/** Throws FamilyTreeCycleError. Exported for tests. */
export function assignGenerations(
  rootId: string,
  ids: string[],
  relations: FamilyRelation[],
): Map<string, number> {
  const deciding = decidingLinks(relations);

  // Spouses become one group, on one row, unless one group is already above the other.
  let groupOf = new Map(ids.map((id) => [id, id]));
  const groupLinks = () => {
    const below = new Map<string, Set<string>>();
    for (const r of deciding) link(below, groupOf.get(r.fromId)!, groupOf.get(r.toId)!);
    return below;
  };
  let below = groupLinks();
  for (const r of relations.filter((x) => x.type === "spouse_of").sort(certainFirst)) {
    const a = groupOf.get(r.fromId)!;
    const b = groupOf.get(r.toId)!;
    if (a === b || reaches(a, b, below) || reaches(b, a, below)) continue;
    groupOf = new Map([...groupOf].map(([id, group]) => [id, group === b ? a : group]));
    below = groupLinks();
  }

  // For each group, the groups below it and the number of links on the longest way there.
  const longest = new Map<string, Map<string, number>>();
  const longestFrom = (group: string): Map<string, number> => {
    const known = longest.get(group);
    if (known) return known;
    const result = new Map<string, number>();
    const reach = (id: string, distance: number) =>
      result.set(id, Math.max(result.get(id) ?? 0, distance));
    for (const child of below.get(group) ?? []) {
      reach(child, 1);
      for (const [id, distance] of longestFrom(child)) reach(id, distance + 1);
    }
    longest.set(group, result);
    return result;
  };

  // Placed groups never move. They are always at least as far apart as the longest way between
  // them, so there is always room for the groups in between.
  const placed = new Map([[groupOf.get(rootId)!, 0]]);
  const groups = [...new Set(ids.map((id) => groupOf.get(id)!))];
  const placeNextToPlaced = (): boolean => {
    for (const group of groups) {
      if (placed.has(group)) continue;
      let lowest = -Infinity;
      let highest = Infinity;
      for (const [other, generation] of placed) {
        const fromOther = longestFrom(other).get(group);
        const toOther = longestFrom(group).get(other);
        if (fromOther !== undefined) lowest = Math.max(lowest, generation + fromOther);
        if (toOther !== undefined) highest = Math.min(highest, generation - toOther);
      }
      const generation = lowest > -Infinity ? lowest : highest;
      if (!Number.isFinite(generation)) continue;
      placed.set(group, generation);
      return true;
    }
    return false;
  };
  // Step and unused disputed links only place people that nothing else has placed.
  const decidingIds = new Set(deciding.map((r) => r.id));
  const loose = relations
    .filter((r) => r.type === "parent_of" && !decidingIds.has(r.id))
    .sort(byId);
  const placeByLooseLink = (): boolean => {
    for (const r of loose) {
      const parent = groupOf.get(r.fromId)!;
      const child = groupOf.get(r.toId)!;
      if (placed.has(parent) === placed.has(child)) continue;
      if (placed.has(parent)) placed.set(child, placed.get(parent)! + 1);
      else placed.set(parent, placed.get(child)! - 1);
      return true;
    }
    return false;
  };
  while (placed.size < groups.length) {
    if (!placeNextToPlaced() && !placeByLooseLink()) {
      throw new Error("Some people in the family tree are not linked to its root");
    }
  }
  return new Map(ids.map((id) => [id, placed.get(groupOf.get(id)!)!]));
}

/**
 * Parents who have a child together. Only certain links count: one line for both parents would
 * hide which of the two is in dispute.
 */
function findCouples(relations: FamilyRelation[]): FamilyCouple[] {
  const key = (a: string, b: string) => [a, b].sort(compare).join(" ");
  const married = new Set(
    relations.filter((r) => r.type === "spouse_of").map((r) => key(r.fromId, r.toId)),
  );
  const couples = new Map<string, FamilyCouple>();
  for (const variant of ["adoptive", "biological"] as const) {
    const parentsByChild = new Map<string, Set<string>>();
    for (const r of relations) {
      if (!isDescent(r) || r.disputed || kindOf(r) !== variant) continue;
      link(parentsByChild, r.toId, r.fromId);
    }
    for (const [childId, parents] of parentsByChild) {
      if (parents.size !== 2) continue;
      const parentIds = [...parents].sort(compare) as [string, string];
      const pair = key(...parentIds);
      const couple = couples.get(`${pair} ${variant}`);
      if (couple) couple.childIds.push(childId);
      else {
        const isMarried = married.has(pair);
        couples.set(`${pair} ${variant}`, {
          parentIds,
          variant,
          childIds: [childId],
          married: isMarried,
        });
      }
    }
  }
  for (const couple of couples.values()) couple.childIds.sort(compare);
  return [...couples].sort(([a], [b]) => compare(a, b)).map(([, couple]) => couple);
}

export async function buildFamilyTree(options: FamilyTreeOptions): Promise<FamilyTree> {
  const store = relationStore(options.fetchRelations);
  const { ids, truncated } = await selectPeople(options, store);
  await store.load(ids);

  const included = new Set(ids);
  const relations: FamilyRelation[] = [];
  const withMore = new Set<string>();
  for (const r of store.all.values()) {
    const hasFrom = included.has(r.fromId);
    const hasTo = included.has(r.toId);
    if (hasFrom && hasTo) relations.push(r);
    else if (hasFrom) withMore.add(r.fromId);
    else if (hasTo) withMore.add(r.toId);
  }
  relations.sort(byId);

  const generations = assignGenerations(options.rootId, ids, relations);
  return {
    people: ids.map((id) => ({
      id,
      generation: generations.get(id)!,
      hasMoreRelatives: withMore.has(id),
    })),
    relations,
    couples: findCouples(relations),
    truncated,
  };
}
