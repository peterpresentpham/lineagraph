import { useEffect, useId, useRef } from "react";
import { Button } from "../components/ui/button";
import { edgeDetailRows } from "./edge-details";
import type { GraphEdge } from "./types";

type Props = {
  edge: GraphEdge;
  /** Names of the two ends, in the direction the relationship reads. */
  source: string;
  target: string;
  onClose: () => void;
};

/** What is known about one relationship. Give it a `key` per edge, so each one takes the focus. */
export function EdgeDetails({ edge, source, target, onClose }: Props) {
  const titleId = useId();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  const rows = edgeDetailRows(edge);

  return (
    <section
      aria-labelledby={titleId}
      className="bg-card mt-3 rounded-2xl border p-4 text-sm"
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <h3
          id={titleId}
          ref={title}
          tabIndex={-1}
          className="focus-visible:ring-ring min-w-0 break-words rounded-sm text-base outline-none focus-visible:ring-2"
        >
          {source} · {edge.typeLabel} · {target}
        </h3>
        <Button type="button" size="sm" variant="secondary" onClick={onClose}>
          Đóng
        </Button>
      </div>
      {rows.length > 0 ? (
        <dl className="mt-3 space-y-2">
          {rows.map((row) => (
            <div key={row.label}>
              <dt className="text-muted-foreground text-xs">{row.label}</dt>
              <dd className="whitespace-pre-line break-words">{row.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-muted-foreground mt-3">Chưa có thông tin chi tiết.</p>
      )}
    </section>
  );
}
