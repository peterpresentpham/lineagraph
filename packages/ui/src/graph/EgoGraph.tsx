import "@xyflow/react/dist/style.css";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  applyNodeChanges,
  useReactFlow,
  type Connection,
  type Node,
  type NodeChange,
} from "@xyflow/react";
import { Button } from "../components/ui/button";
import { EdgeDetails } from "./EdgeDetails";
import { GraphLegend } from "./GraphLegend";
import { edgeTypes } from "./OffsetEdge";
import { draggedIds, relayout } from "./relayout";
import {
  GraphUi,
  TypeFilter,
  buildEdges,
  defaultLink,
  layout,
  nodeTypes,
  useColorMode,
  type EntityNodeData,
  type Pos,
} from "./shared";
import type { EgoApi, EgoGraphData, GraphEdge, GraphNode, RenderNodeLink } from "./types";
import {
  createExpansionGuard,
  initialTenureState,
  loadMoreMessage,
  nextToExpand,
  tenureReducer,
  tenuresForExpand,
  tenuresForLoad,
  visibleGraph,
} from "./visibility";

const FIRST_LIMIT = 40;
// Graphs bigger than this open zoomed on the middle node and its closest neighbours.
const FOCUS_COUNT = 8;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);
const MORE_LIMIT = 30;
// How many past centres the breadcrumb keeps.
const MAX_TRAIL = 8;
// How many relationships the text list shows.
const MAX_LISTED = 300;

type Crumb = { id: string; slug: string; name: string };
type Props = {
  /** Slug or id of the node in the middle. */
  root: string;
  api: EgoApi;
  renderLink?: RenderNodeLink;
  height?: number;
  /** Called when the centre changes (the picker or the URL can follow). */
  onRootChange?: (node: GraphNode) => void;
  /** Admin: open a relationship. Offices, and everything without this, show their details. */
  onEdgeClick?: (edge: GraphEdge) => void;
  /** Admin: drag from one person's bottom dot to another's top dot. */
  onConnect?: (sourceId: string, targetId: string) => void;
  /** Change this to force a reload (for example after an edit). */
  reloadKey?: number;
};

export function EgoGraph(props: Props) {
  return (
    <ReactFlowProvider>
      <Inner {...props} />
    </ReactFlowProvider>
  );
}

function Inner({
  root,
  api,
  renderLink,
  height = 640,
  onRootChange,
  onEdgeClick,
  onConnect,
  reloadKey = 0,
}: Props) {
  const colorMode = useColorMode();
  const { fitView, getNodes } = useReactFlow();
  const [depth, setDepth] = useState(2);
  const [includeDisputed, setIncludeDisputed] = useState(true);
  // undefined = let the server choose (dynasties start with rulers only).
  const [minImportance, setMinImportance] = useState<number | undefined>(undefined);
  const [tenures, dispatchTenures] = useReducer(tenureReducer, initialTenureState);
  const [guard] = useState(createExpansionGuard);
  const [hiddenTypes, setHiddenTypes] = useState<Set<string>>(new Set());
  const [rootRef, setRootRef] = useState(root);
  const [trail, setTrail] = useState<Crumb[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // The nodes the last "load more" or "+N" brought in, to tell when the filters hide them all.
  const [addedIds, setAddedIds] = useState<string[]>([]);
  // Set by "load more" for the one load it starts, which takes it as soon as it begins.
  const idsBeforeLoad = useRef<Set<string> | null>(null);

  // Only the id: the edge is looked up among the visible ones, so it cannot outlive them.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Where the focus goes back to when the details close.
  const opener = useRef<HTMLElement | null>(null);
  const frame = useRef<HTMLDivElement>(null);

  const [graphNodes, setGraphNodes] = useState<Map<string, GraphNode>>(new Map());
  const [graphEdges, setGraphEdges] = useState<Map<string, GraphEdge>>(new Map());
  const [hidden, setHidden] = useState<Record<string, number>>({});
  const [rootId, setRootId] = useState("");
  const [truncated, setTruncated] = useState(false);
  // Threshold the server actually applied (shown, and lowered one step by "Tải thêm").
  const [effMin, setEffMin] = useState(5);
  const [rfNodes, setRfNodes] = useState<Node<EntityNodeData>[]>([]);
  // Nodes the viewer dragged since the graph was loaded; expanding never moves them.
  const dragged = useRef<Set<string>>(new Set());
  // Bumped whenever the view should be re-framed: only for a newly loaded graph, because framing
  // it again after "+N" would move the node the viewer has just clicked.
  const [fitTick, setFitTick] = useState(0);
  // The parent changed the centre (for example through the person picker): start over there.
  // (Skipped when the change only echoes a re-centre made inside the graph.) `centre` is the
  // centre being asked for, even while it loads or after it failed, so that going back to the
  // previous one still loads it. `root` may be an id or a slug, hence both fields.
  const centre = useRef<{ id?: string; slug?: string }>({ id: root, slug: root });
  const changeRoot = useCallback((ref: string, next: { id?: string; slug?: string }) => {
    centre.current = next;
    setRootRef(ref);
    // In the same update as the new centre, so that only one load starts.
    dispatchTenures({ type: "root-changed" });
  }, []);
  useEffect(() => {
    if (centre.current.id === root || centre.current.slug === root) return;
    changeRoot(root, { id: root, slug: root });
    setTrail([]);
  }, [root, changeRoot]);

  // Only the viewer's own choice: sending back what the server applied would load twice.
  const includeTenures = tenuresForLoad(tenures);
  const options = useMemo(
    () => ({ depth, limit: FIRST_LIMIT, includeDisputed, minImportance, includeTenures }),
    [depth, includeDisputed, minImportance, includeTenures],
  );

  // Load the graph around `rootRef`.
  useEffect(() => {
    let cancelled = false;
    const idsBefore = idsBeforeLoad.current;
    idsBeforeLoad.current = null;
    guard.graphChanged();
    setStatus("loading");
    setMessage(null);
    setAddedIds([]);
    setSelectedId(null);
    api
      .graph(rootRef, options)
      .then((data) => {
        if (cancelled) return;
        const positions = layout(data.nodes, data.edges);
        setSelectedId(null);
        setGraphNodes(new Map(data.nodes.map((n) => [n.id, n])));
        setGraphEdges(new Map(data.edges.map((e) => [e.id, e])));
        setHidden(data.hidden);
        setRootId(data.rootId);
        setTruncated(data.truncated);
        setEffMin(data.minImportance ?? 1);
        setAddedIds(
          idsBefore ? data.nodes.map((n) => n.id).filter((id) => !idsBefore.has(id)) : [],
        );
        dispatchTenures({
          type: "loaded",
          includeTenures: data.includeTenures,
          tenureCount: data.edges.filter((e) => e.type === "tenure").length,
        });
        dragged.current = new Set();
        setRfNodes(
          data.nodes.map((n) => ({
            id: n.id,
            type: "entity",
            position: positions.get(n.id)!,
            data: { node: n, isRoot: n.id === data.rootId, hidden: data.hidden[n.id] ?? 0 },
          })),
        );
        const middle = data.nodes.find((n) => n.id === data.rootId);
        if (middle) {
          centre.current = { id: middle.id, slug: middle.slug };
          setTrail((t) =>
            t.some((c) => c.id === middle.id)
              ? t
              : [...t, { id: middle.id, slug: middle.slug, name: middle.name }].slice(-MAX_TRAIL),
          );
        }
        guard.graphReady();
        setStatus("ready");
        setFitTick((t) => t + 1);
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [api, rootRef, options, reloadKey, guard]);

  useEffect(() => {
    if (fitTick === 0) return;
    const t = setTimeout(() => {
      // A long lineage is a tall tree that would shrink to unreadable text when fitted whole, so
      // a big graph opens on the middle node and its closest neighbours; pan or zoom for the rest.
      const all = getNodes();
      const middle = all.find((n) => n.id === rootId);
      if (!middle || all.length <= FOCUS_COUNT) {
        fitView({ padding: 0.15, duration: 300 });
        return;
      }
      const near = [...all]
        .sort((a, b) => dist(a.position, middle.position) - dist(b.position, middle.position))
        .slice(0, FOCUS_COUNT);
      fitView({ nodes: near, padding: 0.2, duration: 300 });
    }, 60);
    return () => clearTimeout(t);
  }, [fitTick, rootId, fitView, getNodes]);

  const expand = useCallback(
    async (nodeId: string) => {
      const version = guard.start();
      if (version === null) return;
      setBusy(true);
      setMessage(null);
      setAddedIds([]);
      try {
        const data: EgoGraphData = await api.expand(nodeId, [...graphNodes.keys()], {
          limit: MORE_LIMIT,
          includeDisputed,
          includeTenures: tenuresForExpand(tenures),
        });
        // The viewer moved to another graph meanwhile: this answer is about the old one.
        if (!guard.isCurrent(version)) return;
        if (data.nodes.length === 0) setMessage("Không còn ai để tải thêm.");
        setAddedIds(data.nodes.map((n) => n.id));
        // Everything loaded takes part, filtered out or not, so toggling a filter moves nothing.
        const allNodes = new Map([...graphNodes, ...data.nodes.map((n) => [n.id, n] as const)]);
        const allEdges = new Map([...graphEdges, ...data.edges.map((e) => [e.id, e] as const)]);
        setGraphNodes(allNodes);
        setGraphEdges(allEdges);
        setHidden(data.hidden);
        setRfNodes((prev) => {
          // Read from `prev`: a node may have been dragged while the API was answering.
          const positions = relayout({
            nodes: [...allNodes.values()],
            edges: [...allEdges.values()],
            current: new Map(prev.map((n) => [n.id, n.position])),
            anchorId: nodeId,
            pinned: dragged.current,
          });
          const existing = new Set(prev.map((n) => n.id));
          const added: Node<EntityNodeData>[] = data.nodes
            .filter((n) => !existing.has(n.id))
            .map((n) => ({
              id: n.id,
              type: "entity",
              position: positions.get(n.id)!,
              data: { node: n, isRoot: false, hidden: data.hidden[n.id] ?? 0 },
            }));
          const updated = prev.map((n) => ({
            ...n,
            position: positions.get(n.id) ?? n.position,
            data: { ...n.data, hidden: data.hidden[n.id] ?? 0 },
          }));
          return [...updated, ...added];
        });
      } catch {
        if (guard.isCurrent(version)) setMessage("Không tải thêm được, thử lại sau.");
      } finally {
        guard.finish();
        setBusy(false);
      }
    },
    [api, graphNodes, graphEdges, includeDisputed, tenures, guard],
  );

  const recenter = useCallback(
    (node: GraphNode) => {
      changeRoot(node.id, { id: node.id, slug: node.slug });
      onRootChange?.(node);
    },
    [onRootChange, changeRoot],
  );

  // Everything that was loaded stays in state; only this part of it is drawn, counted and listed.
  const rootKind = graphNodes.get(rootId)?.kind ?? "person";
  const showAllTenures = tenures.showAll ?? false;
  const visible = useMemo(
    () =>
      visibleGraph({
        rootId,
        rootKind,
        nodeIds: graphNodes.keys(),
        edges: [...graphEdges.values()],
        hiddenTypes,
        showAllTenures,
      }),
    [rootId, rootKind, graphNodes, graphEdges, hiddenTypes, showAllTenures],
  );

  // "Load more": first reveal the next importance tier for the whole graph; once every tier is
  // open, expand the visible node closest to the centre that still has people hidden.
  const nextId = nextToExpand(rootId, visible, hidden);
  const loadMore = () => {
    if (effMin > 1) {
      idsBeforeLoad.current = new Set(graphNodes.keys());
      setMinImportance(effMin - 1);
    } else if (nextId) void expand(nextId);
  };
  const totalHidden = [...visible.nodeIds].reduce((sum, id) => sum + (hidden[id] ?? 0), 0);
  const notice = message ?? loadMoreMessage(addedIds, visible.nodeIds);

  const onNodesChange = useCallback((changes: NodeChange<Node<EntityNodeData>>[]) => {
    for (const id of draggedIds(changes)) dragged.current.add(id);
    setRfNodes((prev) => applyNodeChanges(changes, prev));
  }, []);

  const positions = useMemo(
    () => new Map<string, Pos>(rfNodes.map((n) => [n.id, n.position])),
    [rfNodes],
  );
  const visibleNodes = useMemo(
    () => rfNodes.filter((n) => visible.nodeIds.has(n.id)),
    [rfNodes, visible],
  );
  const edges = useMemo(() => buildEdges(visible.edges, positions), [visible, positions]);

  const selected = visible.edges.find((e) => e.id === selectedId);
  // Closed for good when its line goes away: showing the line again must not reopen it.
  useEffect(() => {
    if (selectedId && !selected) setSelectedId(null);
  }, [selectedId, selected]);

  // The one way to open a relationship, for both the lines and the text list.
  const openEdge = (edge: GraphEdge, from: HTMLElement | null) => {
    if (onEdgeClick && edge.type !== "tenure") {
      onEdgeClick(edge);
      return;
    }
    opener.current = from;
    setSelectedId(edge.id);
  };
  const closeDetails = () => {
    setSelectedId(null);
    (opener.current?.isConnected ? opener.current : frame.current)?.focus();
  };
  const nameOf = (id: string) => graphNodes.get(id)?.name ?? "";

  const toggleType = (type: string) =>
    setHiddenTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });

  const ctx = useMemo(
    () => ({
      renderLink: renderLink ?? defaultLink,
      connectable: Boolean(onConnect),
      onExpand: (id: string) => void expand(id),
      onRecenter: recenter,
    }),
    [renderLink, onConnect, expand, recenter],
  );

  const handleConnect = (c: Connection) => {
    if (c.source && c.target && c.source !== c.target) onConnect?.(c.source, c.target);
  };

  return (
    <GraphUi.Provider value={ctx}>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <label className="text-muted-foreground flex items-center gap-2">
          Số bước
          <select
            value={depth}
            onChange={(e) => setDepth(Number(e.target.value))}
            className="border-input bg-background text-foreground focus-visible:ring-ring h-8 rounded-lg border px-2 outline-none focus-visible:ring-2"
          >
            {[1, 2, 3].map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <label className="text-muted-foreground flex items-center gap-2">
          Hiển thị
          <select
            value={minImportance ?? "auto"}
            onChange={(e) =>
              setMinImportance(e.target.value === "auto" ? undefined : Number(e.target.value))
            }
            className="border-input bg-background text-foreground focus-visible:ring-ring h-8 rounded-lg border px-2 outline-none focus-visible:ring-2"
          >
            <option value="auto">Tự động</option>
            <option value={5}>Chỉ mối quan hệ cốt lõi</option>
            <option value={4}>Quan trọng trở lên</option>
            <option value={3}>Thông thường trở lên</option>
            <option value={2}>Gồm cả quan hệ phụ</option>
            <option value={1}>Tất cả</option>
          </select>
        </label>
        <label className="text-muted-foreground flex items-center gap-2">
          <input
            type="checkbox"
            checked={includeDisputed}
            onChange={(e) => setIncludeDisputed(e.target.checked)}
          />
          Gồm quan hệ còn tranh cãi
        </label>
        <label className="text-muted-foreground flex items-center gap-2">
          <input
            type="checkbox"
            checked={rootKind === "person" ? (tenures.manual ?? tenures.applied) : showAllTenures}
            onChange={(e) => dispatchTenures({ type: "choose", rootKind, value: e.target.checked })}
          />
          Hiện chức vụ
        </label>
        <span className="text-muted-foreground">
          {visible.nodeIds.size} ô hiển thị
          {totalHidden > 0 ? `, còn ${totalHidden} liên kết chưa hiện` : ""}
        </span>
        {(effMin > 1 || nextId) && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busy || status !== "ready"}
            onClick={loadMore}
          >
            {busy ? "Đang tải..." : "Tải thêm"}
          </Button>
        )}
        {notice && <span className="text-muted-foreground">{notice}</span>}
      </div>
      {trail.length > 1 && (
        <nav
          className="text-muted-foreground mb-3 flex flex-wrap items-center gap-1 text-sm"
          aria-label="Đường đi giữa các trung tâm"
        >
          {trail.map((c, i) => (
            <span key={c.id} className="flex items-center gap-1">
              {i > 0 && <span>›</span>}
              {i === trail.length - 1 ? (
                <span className="text-foreground font-medium">{c.name}</span>
              ) : (
                <button
                  type="button"
                  className="hover:text-primary hover:underline"
                  onClick={() => {
                    setTrail(trail.slice(0, i));
                    changeRoot(c.id, { id: c.id, slug: c.slug });
                  }}
                >
                  {c.name}
                </button>
              )}
            </span>
          ))}
        </nav>
      )}
      <div className="mb-3">
        <TypeFilter edges={[...graphEdges.values()]} hidden={hiddenTypes} onToggle={toggleType} />
      </div>
      <GraphLegend />
      <div
        ref={frame}
        tabIndex={-1}
        className="bg-card shadow-card focus-visible:ring-ring relative overflow-hidden rounded-2xl border outline-none focus-visible:ring-2"
        style={{ height }}
      >
        {status !== "ready" && (
          <div className="bg-card/80 text-muted-foreground absolute inset-0 z-10 grid place-items-center">
            {status === "loading" ? "Đang dựng sơ đồ..." : "Không tải được sơ đồ. Thử lại sau."}
          </div>
        )}
        <ReactFlow
          nodes={visibleNodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          colorMode={colorMode}
          onNodesChange={onNodesChange}
          onEdgeClick={(_, edge) => {
            const e = graphEdges.get(edge.id);
            if (e) openEdge(e, frame.current);
          }}
          onConnect={handleConnect}
          nodesConnectable={Boolean(onConnect)}
          elementsSelectable={false}
          edgesFocusable={false}
          minZoom={0.2}
          maxZoom={1.6}
        >
          <Background gap={20} />
          <Controls showInteractive={false} />
          {visibleNodes.length > 12 && (
            <MiniMap pannable zoomable ariaLabel="Bản đồ thu nhỏ" className="!bg-card" />
          )}
        </ReactFlow>
      </div>
      {selected && (
        <EdgeDetails
          key={selected.id}
          edge={selected}
          source={nameOf(selected.source)}
          target={nameOf(selected.target)}
          onClose={closeDetails}
        />
      )}
      {/* The picture cannot be read by assistive technology or used with a keyboard, so the same
          relations as a list of buttons. */}
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-medium">
          Danh sách quan hệ ({visible.edges.length})
        </summary>
        {visible.edges.length > MAX_LISTED && (
          <p className="text-muted-foreground mt-2">Chỉ hiện {MAX_LISTED} quan hệ đầu tiên</p>
        )}
        <ul className="mt-2 max-h-80 space-y-1 overflow-y-auto">
          {visible.edges.slice(0, MAX_LISTED).map((e) => (
            <li key={e.id}>
              <button
                type="button"
                className="hover:text-primary focus-visible:ring-ring w-full rounded-sm px-1 py-1 text-left outline-none hover:underline focus-visible:ring-2"
                onClick={(event) => openEdge(e, event.currentTarget)}
              >
                {nameOf(e.source)} · {e.typeLabel} · {nameOf(e.target)}
              </button>
            </li>
          ))}
        </ul>
      </details>
      <p className="text-muted-foreground mt-2 text-xs">
        Kéo để di chuyển, cuộn hoặc chụm hai ngón để phóng to. Bấm vào tên để xem trang của người
        đó, bấm biểu tượng ◎ để lấy người đó làm trung tâm, bấm “+N” để hiện thêm người liên quan.
        {truncated ? " Sơ đồ đã được giới hạn số người." : ""}
        {onEdgeClick
          ? " Bấm vào đường nối để sửa quan hệ."
          : " Bấm vào đường nối hoặc mở danh sách quan hệ để xem chi tiết."}
        {onConnect ? " Kéo từ chấm dưới của một ô sang chấm trên của ô khác để thêm quan hệ." : ""}
      </p>
    </GraphUi.Provider>
  );
}
