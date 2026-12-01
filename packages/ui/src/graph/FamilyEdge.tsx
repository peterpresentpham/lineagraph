import { BaseEdge, type Edge, type EdgeProps, type EdgeTypes } from "@xyflow/react";
import type { FamilyLine, FamilyLineStyle } from "./family-layout";
import { categoryColor } from "./shared";

export type FamilyEdgeData = {
  line: FamilyLine;
};

const dashes: Record<FamilyLineStyle, string | undefined> = {
  spouse: "6 4",
  parents: undefined,
  biological: undefined,
  adoptive: "10 4",
  // Not simply short dashes: those look the same as the dots of a disputed link.
  step: "12 3 3 3",
};

/** How a line is drawn, shared by the tree and its legend. */
export function familyStroke({ style, disputed }: Pick<FamilyLine, "style" | "disputed">) {
  return {
    stroke: style === "parents" ? "var(--muted-foreground)" : categoryColor.family,
    strokeWidth: style === "parents" ? 1 : 1.6,
    strokeDasharray: disputed ? "2 4" : dashes[style],
  };
}

type Props = EdgeProps<Edge<FamilyEdgeData>>;

/** Follows the corners from familyLayout; where React Flow puts the handles does not matter. */
function FamilyEdge({ id, data }: Props) {
  if (!data) return null;
  const { line } = data;
  const [start] = line.points;
  const path = line.points.map(({ x, y }, i) => `${i === 0 ? "M" : "L"} ${x},${y}`).join(" ");
  const stroke = familyStroke(line);
  const startsAtJoint = line.kind === "child" && line.parents.length === 2;
  return (
    <>
      <BaseEdge id={id} path={path} style={stroke} interactionWidth={0} />
      {startsAtJoint && start && (
        <circle cx={start.x} cy={start.y} r={3} style={{ fill: stroke.stroke }} />
      )}
    </>
  );
}

export const familyEdgeTypes: EdgeTypes = { family: FamilyEdge };
