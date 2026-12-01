import "@xyflow/react/dist/style.css";
import { useEffect, useMemo } from "react";
import {
  Background,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import { familyEdgeTypes, familyStroke, type FamilyEdgeData } from "./FamilyEdge";
import { familyLayout, type FamilyLine } from "./family-layout";
import {
  GraphUi,
  NODE_HEIGHT,
  NODE_WIDTH,
  defaultLink,
  nodeTypes,
  useColorMode,
  type EntityNodeData,
} from "./shared";
import type { FamilyTreeData, RenderNodeLink } from "./types";

// A bigger tree opens on the people closest to the root, so that names stay readable.
const FOCUS_COUNT = 8;

const legend: { label: string; line: Pick<FamilyLine, "style" | "disputed"> }[] = [
  { label: "Vợ chồng", line: { style: "spouse", disputed: false } },
  {
    label: "Nét liền mảnh: cha mẹ có con chung, dữ liệu chưa ghi là vợ chồng",
    line: { style: "parents", disputed: false },
  },
  { label: "Cha/mẹ ruột và con", line: { style: "biological", disputed: false } },
  { label: "Cha/mẹ nuôi và con", line: { style: "adoptive", disputed: false } },
  { label: "Cha/mẹ kế và con", line: { style: "step", disputed: false } },
  { label: "Còn tranh cãi", line: { style: "biological", disputed: true } },
];

type Props = {
  tree: FamilyTreeData;
  /** How to link a person's name to their page; defaults to a plain anchor. */
  renderLink?: RenderNodeLink;
  height?: number;
};

/** A family tree: every row is one generation. It only shows; nothing can be moved or edited. */
export function FamilyTree(props: Props) {
  return (
    <ReactFlowProvider>
      <Inner {...props} />
    </ReactFlowProvider>
  );
}

function Inner({ tree, renderLink, height = 640 }: Props) {
  const colorMode = useColorMode();
  const { fitView } = useReactFlow();
  const { positions, lines } = useMemo(() => familyLayout(tree), [tree]);

  const nodes = useMemo(
    () =>
      tree.people.map((person): Node<EntityNodeData> => ({
        id: person.id,
        type: "entity",
        position: positions.get(person.id)!,
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
        // React Flow turns the mouse off for nodes that cannot be moved or selected, and with it
        // the links inside them.
        style: { pointerEvents: "all" },
        data: { node: person, isRoot: person.id === tree.rootId, hidden: 0, fixedHeight: true },
      })),
    [tree, positions],
  );
  const edges = useMemo(
    () =>
      lines.map((line): Edge<FamilyEdgeData> => {
        const [source, target] =
          line.kind === "couple" ? line.partners : [line.parents[0]!, line.child];
        return { id: line.id, type: "family", source, target, data: { line } };
      }),
    [lines],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      const root = positions.get(tree.rootId)!;
      const distance = (id: string) => {
        const { x, y } = positions.get(id)!;
        return Math.hypot(x - root.x, y - root.y);
      };
      const near = tree.people
        .map(({ id }) => ({ id }))
        .sort((a, b) => distance(a.id) - distance(b.id))
        .slice(0, FOCUS_COUNT);
      void fitView({ nodes: near, padding: 0.2, maxZoom: 1 });
    }, 60);
    return () => clearTimeout(timer);
  }, [tree, positions, fitView]);

  const context = useMemo(
    () => ({ renderLink: renderLink ?? defaultLink, connectable: false }),
    [renderLink],
  );

  return (
    <GraphUi.Provider value={context}>
      <details className="bg-card mb-3 rounded-2xl border px-4 py-3 text-sm">
        <summary className="cursor-pointer font-medium">Chú giải</summary>
        <p className="mt-3">
          <strong>Mỗi hàng là một đời.</strong> Đời trên ở phía trên, con cháu ở phía dưới.
        </p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {legend.map(({ label, line }) => (
            <li key={label} className="flex items-center gap-3">
              <svg width="48" height="8" className="shrink-0" aria-hidden>
                <line x1="0" y1="4" x2="48" y2="4" style={familyStroke(line)} />
              </svg>
              {label}
            </li>
          ))}
        </ul>
      </details>
      <div
        className="bg-card shadow-card relative overflow-hidden rounded-2xl border"
        style={{ height }}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={familyEdgeTypes}
          colorMode={colorMode}
          nodesDraggable={false}
          nodesConnectable={false}
          nodesFocusable={false}
          edgesFocusable={false}
          elementsSelectable={false}
          minZoom={0.2}
          maxZoom={1.6}
        >
          <Background gap={20} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </GraphUi.Provider>
  );
}
