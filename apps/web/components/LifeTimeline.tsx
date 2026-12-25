import Link from "next/link";
import { order } from "@/lib/motion";
import type { DateValue } from "@/lib/types";

export type TimelineItem = {
  date: DateValue | null;
  title: string;
  detail?: string;
  href?: string;
};

type Props = { items: TimelineItem[] };

// A vertical life line: dated entries in order, each with its date on the left.
export function LifeTimeline({ items }: Props) {
  return (
    <ol>
      {items.map((item, i) => (
        <li
          key={i}
          data-reveal
          style={order(i)}
          className="before:bg-border relative grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-8 pb-5 before:absolute before:bottom-0 before:left-[7.5rem] before:top-3 before:w-px last:pb-0 last:before:hidden"
        >
          <span
            className="bg-primary absolute left-[7.5rem] top-2 size-2.5 -translate-x-1/2 rounded-full"
            aria-hidden
          />
          <span className="text-muted-foreground text-right tabular-nums">{item.date?.label}</span>
          <span>
            <span className="block font-semibold">
              {item.href ? (
                <Link href={item.href} className="text-foreground underline decoration-1">
                  {item.title}
                </Link>
              ) : (
                item.title
              )}
            </span>
            {item.detail && (
              <span className="text-muted-foreground block text-[0.9375rem]">{item.detail}</span>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}
