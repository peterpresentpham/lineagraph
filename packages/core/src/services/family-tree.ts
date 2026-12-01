import { ServiceError, notFound } from "../errors";
import { FamilyTreeCycleError, buildFamilyTree, type FamilyCouple } from "../relations/family-tree";
import {
  edgeFromRow,
  fetchLinkRows,
  graphNodes,
  resolveNode,
  type EgoEdge,
  type GraphNode,
} from "./graph";

export type FamilyTreeOptions = {
  /** Generations above the person. */
  up?: number;
  /** Generations below the person. */
  down?: number;
  /** Maximum number of people. */
  limit?: number;
  includeDisputed?: boolean;
};

export type FamilyTreeEdge = EgoEdge & { variant: string | null };

export type FamilyTreeView = {
  rootId: string;
  /** Generation 0 is the root's; it grows towards the descendants. */
  people: (GraphNode & { generation: number; hasMoreRelatives: boolean })[];
  edges: FamilyTreeEdge[];
  couples: FamilyCouple[];
  /** People were left out because of `limit`, not because the generations ended. */
  truncated: boolean;
};

/** The family around one person, with everyone's generation. Only parents and spouses count. */
export async function getFamilyTree(
  slugOrId: string,
  { up = 3, down = 3, limit = 100, includeDisputed = true }: FamilyTreeOptions = {},
): Promise<FamilyTreeView> {
  const root = await resolveNode(slugOrId);
  if (root.kind !== "person") throw notFound("nhân vật");

  // A relation can be fetched from both of its ends, hence the map.
  const edges = new Map<string, FamilyTreeEdge>();
  const fetchRelations = async (ids: string[]) => {
    const rows = await fetchLinkRows(ids, { types: ["parent_of", "spouse_of"], includeDisputed });
    return rows.map((row) => {
      edges.set(row.id, { ...edgeFromRow(row), variant: row.variant });
      return {
        id: row.id,
        type: row.type as "parent_of" | "spouse_of",
        fromId: row.from_id,
        toId: row.to_id,
        variant: row.variant,
        disputed: row.disputed,
      };
    });
  };

  try {
    const tree = await buildFamilyTree({ rootId: root.id, up, down, limit, fetchRelations });
    const nodes = new Map((await graphNodes(tree.people.map((p) => p.id))).map((n) => [n.id, n]));
    return {
      rootId: root.id,
      people: tree.people.map(({ id, generation, hasMoreRelatives }) => ({
        ...nodes.get(id)!,
        generation,
        hasMoreRelatives,
      })),
      edges: tree.relations.map((r) => edges.get(r.id)!),
      couples: tree.couples,
      truncated: tree.truncated,
    };
  } catch (err) {
    if (err instanceof FamilyTreeCycleError) {
      throw new ServiceError(
        409,
        "Dữ liệu cha mẹ – con của gia đình này bị lặp vòng, nên chưa dựng được cây",
      );
    }
    throw err;
  }
}
