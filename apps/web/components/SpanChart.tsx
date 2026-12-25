import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@lineagraph/ui";
import { makeTimeScale, yearLabel } from "@/lib/time-scale";

export type SpanRow = {
  key: string;
  href: string;
  title: string;
  /** Order number in front of the title (rulers of a dynasty). */
  index?: number | null;
  meta?: ReactNode;
  /** The dates as text; the bar only repeats them. */
  years: string;
  /** Null when undated: the row is listed without a bar. */
  from: number | null;
  /** Null when the end is unknown: the bar fades out. */
  to: number | null;
  tone?: "primary" | "info" | "highlight";
};

type Props = {
  rows: SpanRow[];
  /** Bars are cut here, so one very long span does not squash the others. */
  clipTo?: number;
};

const bars = { primary: "bg-primary", info: "bg-info", highlight: "bg-highlight" } as const;
const FADE = "linear-gradient(90deg, #000 30%, transparent)";
const columns =
  "md:grid-cols-[minmax(0,17rem)_minmax(0,1fr)_9.5rem] md:gap-x-6 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3";

/** Rows of names with their span in time drawn to one shared scale. */
export function SpanChart({ rows, clipTo = Infinity }: Props) {
  const scale = makeTimeScale(
    rows
      .filter((r) => r.from !== null)
      .map((r) => ({ from: r.from!, to: Math.max(r.from!, Math.min(r.to ?? r.from!, clipTo)) })),
  );
  const axis = scale && (
    <div className={cn(columns, "text-muted-foreground text-xs")} aria-hidden>
      <div className="relative col-span-2 h-6 md:col-span-1 md:col-start-2">
        {scale.ticks.map(({ year, at }, i) => (
          <span
            key={year}
            className={cn(
              "absolute whitespace-nowrap tabular-nums",
              // Every other label on a phone, where they would run into each other.
              scale.ticks.length > 5 && i % 2 === 1 && "max-md:hidden",
            )}
            style={{ left: `${at}%`, transform: `translateX(-${at}%)` }}
          >
            {yearLabel(year)}
          </span>
        ))}
      </div>
    </div>
  );

  return (
    <div>
      {axis}
      <ol className="border-t">
        {rows.map((row) => {
          const open = row.to === null || row.to > clipTo;
          const left = scale && row.from !== null ? scale.position(row.from) : null;
          const right =
            scale && row.from !== null
              ? scale.position(Math.max(row.from, Math.min(row.to ?? row.from, clipTo)))
              : null;
          return (
            <li key={row.key} className="border-b" data-reveal>
              <Link
                href={row.href}
                className={cn(
                  columns,
                  "text-foreground hover:bg-muted group items-center gap-y-1.5 py-2.5 no-underline transition-colors hover:no-underline",
                )}
              >
                <span className="flex min-w-0 items-baseline gap-2.5">
                  {row.index != null && (
                    <span className="text-muted-foreground w-5 shrink-0 text-right text-sm tabular-nums">
                      {row.index}
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="group-hover:text-primary block font-semibold leading-snug">
                      {row.title}
                    </span>
                    {row.meta && (
                      <span className="text-muted-foreground block text-sm leading-snug">
                        {row.meta}
                      </span>
                    )}
                  </span>
                </span>
                <span className="text-muted-foreground text-right text-sm tabular-nums md:order-last">
                  {row.years}
                </span>
                {scale && (
                  <span className="relative col-span-2 h-3 md:col-span-1 md:h-6" aria-hidden>
                    {scale.ticks.map(({ year, at }) => (
                      <span
                        key={year}
                        className="bg-border absolute inset-y-0 w-px"
                        style={{ left: `${at}%` }}
                      />
                    ))}
                    {scale.breaks.map((b) => (
                      <span
                        key={b.at}
                        className="text-muted-foreground absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-xs leading-none"
                        style={{ left: `${b.at}%` }}
                      >
                        ⋯
                      </span>
                    ))}
                    {left !== null && right !== null && (
                      <span
                        className={cn(
                          "span-bar absolute top-1/2 h-2.5 -translate-y-1/2 rounded-[2px] md:h-3",
                          bars[row.tone ?? "primary"],
                        )}
                        style={{
                          left: `min(${left}%, calc(100% - 0.375rem))`,
                          width: `max(${right - left}%, ${open ? "2.5rem" : "0.375rem"})`,
                          maxWidth: `max(${100 - left}%, 0.375rem)`,
                          maskImage: open ? FADE : undefined,
                        }}
                      />
                    )}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
      {scale && scale.breaks.length > 0 && (
        <p className="text-muted-foreground mt-3 text-sm">
          Dấu ⋯ là khoảng thời gian chưa có dữ liệu, đã được rút ngắn (
          {scale.breaks.map((b) => `${b.years} năm`).join(", ")}).
        </p>
      )}
    </div>
  );
}
