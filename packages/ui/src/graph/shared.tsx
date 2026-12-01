import { createContext, useContext, useEffect, useState } from "react";
import dagre from "@dagrejs/dagre";
import { Handle, MarkerType, Position, type Edge, type Node, type NodeProps } from "@xyflow/react";
import { Crosshair } from "lucide-react";
import { cn } from "../lib/utils";
import { edgeRoutes, type EdgeRoute } from "./edge-routes";
import type { GraphEdge, GraphNode, RenderNodeLink } from "./types";

export const NODE_WIDTH = 200;
export const NODE_HEIGHT = 74;
export const GAP = 30;

export type EntityNodeData = {
  node: GraphNode;
  isRoot: boolean;
  hidden: number;
  /** Exactly NODE_HEIGHT tall, however long the name is, so that lines can meet its edges. */
  fixedHeight?: boolean;
};

type GraphUiContext = {
  renderLink: RenderNodeLink;
  connectable: boolean;
  onExpand?: (nodeId: string) => void;
  onRecenter?: (node: GraphNode) => void;
};
/** How a node name links to its page when the host app supplies no router link. */
export const defaultLink: RenderNodeLink = (node, { className, children }) => (
  <a href={`/${node.kind}/${node.slug}`} className={className}>
    {children}
  </a>
);
export const GraphUi = createContext<GraphUiContext>({
  renderLink: defaultLink,
  connectable: false,
});

// Follows the site theme (data-theme attribute, or the OS setting) so React Flow's own
// controls and minimap match.
export function useColorMode(): "light" | "dark" {
  const [mode, setMode] = useState<"light" | "dark">("light");
  useEffect(() => {
    const read = () => {
      const attr = document.documentElement.getAttribute("data-theme");
      if (attr === "dark" || attr === "light") return attr;
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    };
    setMode(read());
    const observer = new MutationObserver(() => setMode(read()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onMedia = () => setMode(read());
    media.addEventListener("change", onMedia);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", onMedia);
    };
  }, []);
  return mode;
}

function EntityNode({ data }: NodeProps<Node<EntityNodeData>>) {
  const { node, isRoot, hidden, fixedHeight } = data;
  const { renderLink, connectable, onExpand, onRecenter } = useContext(GraphUi);
  const years =
    node.birth || node.death ? `${node.birth?.label ?? "?"} – ${node.death?.label ?? "?"}` : "";
  const handle = connectable ? "!size-2.5 !border-primary !bg-card" : "!opacity-0";
  return (
    <div
      className={cn(
        "bg-card text-card-foreground hover:border-primary relative rounded-md border px-3 py-2 shadow-sm transition-colors",
        isRoot && "border-primary ring-primary ring-1",
        node.kind === "polity" && "border-gold bg-accent",
      )}
      title={fixedHeight ? [node.name, years].filter(Boolean).join("\n") : undefined}
      style={{ width: NODE_WIDTH, [fixedHeight ? "height" : "minHeight"]: NODE_HEIGHT }}
    >
      <Handle
        id="t"
        type="target"
        position={Position.Top}
        className={handle}
        isConnectable={connectable}
      />
      <Handle
        id="b"
        type="source"
        position={Position.Bottom}
        className={handle}
        isConnectable={connectable}
      />
      <Handle
        id="l"
        type="source"
        position={Position.Left}
        className="!opacity-0"
        isConnectable={false}
      />
      <Handle
        id="lt"
        type="target"
        position={Position.Left}
        className="!opacity-0"
        isConnectable={false}
      />
      <Handle
        id="r"
        type="source"
        position={Position.Right}
        className="!opacity-0"
        isConnectable={false}
      />
      <Handle
        id="rt"
        type="target"
        position={Position.Right}
        className="!opacity-0"
        isConnectable={false}
      />
      {renderLink(node, {
        className: "block pr-5 text-foreground no-underline hover:no-underline",
        children: (
          <>
            <div
              className={cn("text-sm font-semibold leading-tight", fixedHeight && "line-clamp-2")}
            >
              {node.name}
            </div>
            {years && (
              <div
                className={cn("text-muted-foreground mt-0.5 text-xs", fixedHeight && "truncate")}
              >
                {years}
              </div>
            )}
            {node.offices.slice(0, 2).map((o) => (
              <div
                key={o}
                className="bg-muted text-muted-foreground mt-1 truncate rounded-sm px-1.5 py-0.5 text-[11px]"
              >
                {o}
              </div>
            ))}
          </>
        ),
      })}
      {onRecenter && !isRoot && (
        <button
          type="button"
          title="Lấy làm trung tâm"
          aria-label="Lấy làm trung tâm"
          onClick={() => onRecenter(node)}
          className="nodrag text-muted-foreground hover:text-primary focus-visible:ring-ring absolute right-0 top-0 grid size-8 place-items-center rounded-md outline-none focus-visible:ring-2"
        >
          <Crosshair className="size-3.5" />
        </button>
      )}
      {onExpand && hidden > 0 && (
        <button
          type="button"
          title={`Còn ${hidden} người liên quan chưa hiện`}
          onClick={() => onExpand(node.id)}
          className="nodrag border-primary bg-card text-primary hover:bg-primary hover:text-primary-foreground focus-visible:ring-ring absolute -bottom-2 -right-2 min-w-7 rounded-full border px-2 text-xs font-semibold leading-6 outline-none after:absolute after:-inset-2 after:content-[''] focus-visible:ring-2"
        >
          +{hidden}
        </button>
      )}
    </div>
  );
}
export const nodeTypes = { entity: EntityNode };

export type Pos = { x: number; y: number };

/**
 * The edges that shape the tree, as [upper, lower] node ids, or null for edges that are only
 * drawn on top. Edges are stored in their primary direction, so "A successor_of B" (A follows B)
 * puts B above A, and "person founder_of polity" puts the polity above its founder.
 */
function hierarchyOf(e: GraphEdge): [string, string] | null {
  switch (e.type) {
    case "parent_of":
    case "succeeded_by":
      return [e.source, e.target];
    case "successor_of":
    case "founder_of":
    case "split_from":
    case "vassal_of":
      return [e.target, e.source];
    default:
      return null;
  }
}

/**
 * Lineage links (parent -> child, predecessor -> successor, polity -> founder) decide the layout:
 * the older node sits above the newer one, like a family tree. Spouses, then siblings, are moved
 * onto one row when that keeps them below those above them and above those below them, and rows
 * are spread out so nothing overlaps. Every other relationship is drawn on top without moving
 * anything. (dagre cannot lay out zero-length edges, so spouses and siblings are not part of the
 * dagre graph.)
 */
export function layout(nodes: GraphNode[], edges: GraphEdge[]): Map<string, Pos> {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: "TB", nodesep: 50, ranksep: 90, marginx: 20, marginy: 20 });
  g.setDefaultEdgeLabel(() => ({}));
  for (const n of nodes) g.setNode(n.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  const hasParent = new Set<string>();
  const below = new Map<string, string[]>();
  for (const e of edges) {
    const link = hierarchyOf(e);
    if (!link) continue;
    const [upper, lower] = link;
    g.setEdge(upper, lower, { minlen: 1, weight: 2 });
    hasParent.add(lower);
    below.set(upper, [...(below.get(upper) ?? []), lower]);
  }
  dagre.layout(g);
  const pos = new Map(
    nodes.map((n) => {
      const p = g.node(n.id);
      return [n.id, { x: p.x - NODE_WIDTH / 2, y: p.y - NODE_HEIGHT / 2 }] as const;
    }),
  );

  // Each node starts as a group of its own; a couple becomes one group, always on one row.
  const groups = new Map(nodes.map((n) => [n.id, [n.id]]));
  const step = NODE_WIDTH + GAP;
  const canMoveTo = (group: string[], y: number) =>
    group.every(
      (id) => !hasParent.has(id) && (below.get(id) ?? []).every((lower) => y < pos.get(lower)!.y),
    );
  /** Moves one end's group beside the other's: [the group that stayed, the one that moved]. */
  const bringTogether = (e: GraphEdge): [string[], string[]] | null => {
    const source = groups.get(e.source)!;
    const target = groups.get(e.target)!;
    if (source === target) return null;
    for (const [anchor, moving] of [
      [source, target],
      [target, source],
    ] as const) {
      const y = pos.get(anchor[0]!)!.y;
      if (!canMoveTo(moving, y)) continue;
      const right = Math.max(...anchor.map((id) => pos.get(id)!.x));
      moving.forEach((id, i) => pos.set(id, { x: right + step * (i + 1), y }));
      return [anchor, moving];
    }
    return null;
  };
  for (const e of edges) {
    if (e.type !== "spouse_of") continue;
    const pair = bringTogether(e);
    if (!pair) continue;
    const couple = pair.flat();
    for (const id of couple) groups.set(id, couple);
  }
  for (const e of edges) if (e.type === "sibling_of") bringTogether(e);

  // Push apart what now shares a row and overlaps, keeping each couple side by side.
  const rows = new Map<number, string[][]>();
  for (const group of new Set(groups.values())) {
    const { y } = pos.get(group[0]!)!;
    rows.set(y, [...(rows.get(y) ?? []), group]);
  }
  for (const [y, row] of rows) {
    const blocks = row
      .map((ids) => ({
        ids,
        x: Math.min(...ids.map((id) => pos.get(id)!.x)),
        firstId: ids.reduce((a, b) => (a < b ? a : b)),
      }))
      .sort((a, b) => a.x - b.x || (a.firstId < b.firstId ? -1 : 1));
    let minX = -Infinity;
    for (const { ids, x } of blocks) {
      const start = Math.max(x, minX);
      ids.forEach((id, i) => pos.set(id, { x: start + step * i, y }));
      minX = start + step * ids.length;
    }
  }
  return pos;
}

export const overlaps = (a: Pos, b: Pos) =>
  Math.abs(a.x - b.x) < NODE_WIDTH + GAP && Math.abs(a.y - b.y) < NODE_HEIGHT + GAP;

export const categoryColor: Record<string, string> = {
  family: "var(--info)",
  politics: "var(--primary)",
  personal: "var(--highlight)",
  other: "var(--muted-foreground)",
};

/** Stroke pattern for an edge, shared by the graph and the legend. undefined = solid line. */
export function edgeDash(
  e: Pick<GraphEdge, "type" | "category" | "symmetric" | "disputed">,
): string | undefined {
  if (e.disputed) return "2 4";
  if (e.type === "spouse_of") return "6 4";
  if (e.type === "sibling_of") return "10 3 2 3";
  if (e.category === "family" && !e.symmetric) return undefined;
  return e.symmetric ? "6 4" : "3 3";
}

// How far apart the curves between the same two nodes are. Labels are wider than they are tall, so
// curves that are side by side need more room to keep one label from covering part of another.
const ROUTE_GAP = { x: 80, y: 48 };

type Route = Pick<Edge, "source" | "target" | "sourceHandle" | "targetHandle" | "type" | "data">;

/** Which ends, handles and line shape an edge uses, so that no two edges of a pair coincide. */
function routeEdge(e: GraphEdge, from: Pos, to: Pos, { index, count }: EdgeRoute): Route {
  // Boxes dragged side by side are rarely level. Several edges between them need the sides as long
  // as the boxes still overlap in height: from bottom to top, they would run behind the boxes.
  const sameRow = Math.abs(from.y - to.y) < (count === 1 ? 10 : NODE_HEIGHT);
  if (sameRow || (count === 1 && e.symmetric)) {
    const leftToRight = from.x <= to.x;
    return {
      source: e.source,
      target: e.target,
      sourceHandle: leftToRight ? "r" : "l",
      targetHandle: leftToRight ? "lt" : "rt",
      ...(count === 1
        ? { type: "straight" }
        : { type: "offset", data: { axis: "y", offset: (index - (count - 1) / 2) * ROUTE_GAP.y } }),
    };
  }
  // The upper node must be React Flow's source (bottom handle) and the lower one its target (top
  // handle), whichever way the relationship is stored (a successor sits below its predecessor).
  const [source, target] = from.y > to.y ? [e.target, e.source] : [e.source, e.target];
  const ends = { source, target, sourceHandle: "b", targetHandle: "t" };
  if (index === 0) return { ...ends, type: "smoothstep" };
  // Curves stay in the gap between the rows. Going around the sides would pass behind other boxes
  // of a row, and look like a link to them. Offsets: -80, 80, -160, 160...
  const offset = (index % 2 === 1 ? -1 : 1) * ROUTE_GAP.x * Math.ceil(index / 2);
  return { ...ends, type: "offset", data: { axis: "x", offset } };
}

/** React Flow edges for the visible relationships; line style tells family from other links. */
export function buildEdges(edges: GraphEdge[], positions: Map<string, Pos>): Edge[] {
  const drawn = edges.filter((e) => positions.has(e.source) && positions.has(e.target));
  const routes = edgeRoutes(drawn);
  return drawn.map((e) => {
    const route = routeEdge(
      e,
      positions.get(e.source)!,
      positions.get(e.target)!,
      routes.get(e.id)!,
    );
    const color = categoryColor[e.category] ?? categoryColor.other;
    const label =
      e.type === "parent_of" ? e.text : [e.typeLabel, e.text].filter(Boolean).join(" · ");
    // The arrowhead stays at the stored target, even when the ends were swapped.
    const arrow = e.symmetric ? undefined : { type: MarkerType.ArrowClosed, color };
    return {
      id: e.id,
      ...route,
      label: label || undefined,
      labelStyle: { fontSize: 11, fill: "var(--foreground)" },
      labelBgStyle: { fill: "var(--card)" },
      labelBgPadding: [4, 2] as [number, number],
      style: {
        stroke: color,
        strokeWidth: e.category === "family" && !e.symmetric ? 1.6 : 1.4,
        strokeDasharray: edgeDash(e),
        cursor: "pointer",
      },
      ...(route.target === e.target ? { markerEnd: arrow } : { markerStart: arrow }),
    } satisfies Edge;
  });
}

/**
 * The relationship types to offer as filters, once each; offices have their own switch. A single
 * type is not worth a filter, unless it is hidden and so needs a way back.
 */
export function filterTypes(
  edges: GraphEdge[],
  hidden: ReadonlySet<string>,
): { type: string; label: string }[] {
  const labels = new Map<string, string>();
  for (const e of edges) {
    if (e.type !== "tenure" && !labels.has(e.type)) labels.set(e.type, e.typeLabel);
  }
  const types = [...labels].map(([type, label]) => ({ type, label }));
  return types.length >= 2 || types.some((t) => hidden.has(t.type)) ? types : [];
}

type TypeFilterProps = {
  edges: GraphEdge[];
  hidden: Set<string>;
  onToggle: (type: string) => void;
};

/** One filter chip per relationship type present in the data. */
export function TypeFilter({ edges, hidden, onToggle }: TypeFilterProps) {
  const types = filterTypes(edges, hidden);
  if (types.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {types.map(({ type, label }) => (
        <button
          key={type}
          type="button"
          aria-pressed={!hidden.has(type)}
          onClick={() => onToggle(type)}
          className={cn(
            "rounded-full border px-3 py-1 text-xs transition-colors",
            hidden.has(type)
              ? "bg-card text-muted-foreground line-through"
              : "border-primary bg-accent text-foreground",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
