export type DateLabel = {
  year: number;
  month: number | null;
  day: number | null;
  approximate: boolean;
  calendar?: "gregorian" | "julian";
  label: string;
};

export type GraphNode = {
  id: string;
  slug: string;
  kind: "person" | "polity";
  name: string;
  sex: "male" | "female" | "unknown" | null;
  birth: DateLabel | null;
  death: DateLabel | null;
  /** Offices held in the polity the graph is about, e.g. "Hoàng đế (1428 – 1433)". */
  offices: string[];
};

export type GraphEdge = {
  id: string;
  /** Edge reads source -> target in its stored (primary) direction. */
  source: string;
  target: string;
  type: string;
  typeLabel: string;
  category: string;
  symmetric: boolean;
  text: string | null;
  disputed: boolean;
  /** 1 (minor) to 5 (core). */
  importance?: number;
  // Shown in the edge's details; an older API does not send them.
  start?: DateLabel | null;
  end?: DateLabel | null;
  note?: string | null;
  disputeNote?: string | null;
  /** 1 (a guess) to 5 (well attested). */
  confidence?: number | null;
};

export type GraphView = { rootId: string; nodes: GraphNode[]; edges: GraphEdge[] };

/** A graph plus, per node, how many neighbours are not drawn yet. */
export type EgoGraphData = GraphView & {
  hidden: Record<string, number>;
  truncated: boolean;
  /** Importance threshold the server applied (1-5). */
  minImportance?: number;
  /** Whether the server followed office-holding links; an older API does not send it. */
  includeTenures?: boolean;
};

/** The family around one person; every row of the drawing is one generation. */
export type FamilyTreeData = {
  rootId: string;
  /** Generation 0 is the root's; it grows towards the descendants. */
  people: (GraphNode & { generation: number; hasMoreRelatives: boolean })[];
  edges: (GraphEdge & { variant: string | null })[];
  /** Two certain parents and their children; `married` only if a spouse relation says so. */
  couples: {
    parentIds: [string, string];
    variant: "biological" | "adoptive";
    childIds: string[];
    married: boolean;
  }[];
  /** People were left out because of the size limit, not because the generations ended. */
  truncated: boolean;
};

export type EgoOptions = {
  depth: number;
  limit: number;
  includeDisputed: boolean;
  /** Show only links at or above this importance (1-5); omit for the server default. */
  minImportance?: number;
  /** Follow office-holding links; omit for the server default. */
  includeTenures?: boolean;
};

export type EgoApi = {
  graph: (root: string, options: EgoOptions) => Promise<EgoGraphData>;
  expand: (
    nodeId: string,
    known: string[],
    options: { limit: number; includeDisputed: boolean; includeTenures: boolean },
  ) => Promise<EgoGraphData>;
};

/** How a node's name links to its page; each app supplies its own router link. */
export type RenderNodeLink = (
  node: GraphNode,
  props: { className: string; children: React.ReactNode },
) => React.ReactNode;
