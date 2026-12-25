import { EventCard } from "@/components/EventCard";
import { centuryLabel, centuryOf } from "@/lib/labels";
import type { EventSummary } from "@/lib/types";

type Props = { events: EventSummary[] };

/** Events in order down one line, under the century they began in. */
export function EventTimeline({ events }: Props) {
  const groups = new Map<number | null, EventSummary[]>();
  for (const e of events) {
    const century = e.start ? centuryOf(e.start.year) : null;
    groups.set(century, [...(groups.get(century) ?? []), e]);
  }
  return (
    <div className="flex flex-col gap-12">
      {[...groups].map(([century, items]) => (
        <section
          key={century ?? "undated"}
          className="grid gap-x-10 gap-y-5 lg:grid-cols-[13rem_1fr]"
        >
          <h2 className="top-22 self-start text-3xl lg:sticky" data-reveal>
            {century === null ? "Chưa rõ thời gian" : centuryLabel(century)}
          </h2>
          <ol className="before:bg-border relative before:absolute before:bottom-6 before:left-5 before:top-6 before:w-px">
            {items.map((e) => (
              <li key={e.id} className="relative pb-4 last:pb-0" data-reveal>
                <EventCard event={e} onLine />
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
