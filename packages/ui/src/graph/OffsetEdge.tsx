import { BaseEdge, type Edge, type EdgeProps, type EdgeTypes } from "@xyflow/react";
import { offsetPath } from "./edge-routes";

export type OffsetEdgeData = { offset: number; axis: "x" | "y" };

type Props = EdgeProps<Edge<OffsetEdgeData>>;

/** A curve bent away from the straight line, for pairs of nodes joined by several edges. */
function OffsetEdge({ sourceX, sourceY, targetX, targetY, data, ...props }: Props) {
  const { path, labelX, labelY } = offsetPath(
    { sourceX, sourceY, targetX, targetY },
    data?.offset ?? 0,
    data?.axis ?? "y",
  );
  return (
    <BaseEdge
      id={props.id}
      path={path}
      labelX={labelX}
      labelY={labelY}
      label={props.label}
      labelStyle={props.labelStyle}
      labelShowBg={props.labelShowBg}
      labelBgStyle={props.labelBgStyle}
      labelBgPadding={props.labelBgPadding}
      labelBgBorderRadius={props.labelBgBorderRadius}
      style={props.style}
      markerStart={props.markerStart}
      markerEnd={props.markerEnd}
      interactionWidth={props.interactionWidth}
    />
  );
}

export const edgeTypes: EdgeTypes = { offset: OffsetEdge };
