import { SpanChart } from "@/components/SpanChart";
import { getLabels } from "@/lib/api";
import { searchKindLabels, yearSpan } from "@/lib/labels";
import type { TimelineEntry } from "@/lib/types";

type Props = {
  entries: TimelineEntry[];
  /** Cuts bars that run past this year, such as a dynasty in the century it began. */
  clipTo?: number;
};

const tones = { person: "primary", polity: "info", event: "highlight" } as const;

// Dated entries (people, polities, events) on one time axis, shared by the timeline and the
// "year" results of the search page.
export async function TimelineList({ entries, clipTo }: Props) {
  const [polityLabels, eventLabels] = await Promise.all([
    getLabels("polity_type"),
    getLabels("event_type"),
  ]);
  const labels = { polity: polityLabels, event: eventLabels };

  return (
    <SpanChart
      clipTo={clipTo}
      rows={entries.map((e) => {
        const from = e.start?.year ?? e.end?.year ?? null;
        const isEvent = e.kind === "event";
        return {
          key: `${e.kind}-${e.slug}`,
          href: `/${e.kind}/${e.slug}`,
          title: e.name,
          // Most rows are people; saying so on each would only add noise.
          meta:
            e.kind === "person"
              ? undefined
              : (labels[e.kind][e.detail ?? ""] ?? searchKindLabels[e.kind]),
          years: isEvent && !e.end ? (e.start?.label ?? "?") : yearSpan(e.start, e.end),
          from,
          // An event with one date is a point; a life or a reign without an end stays open.
          to: e.end?.year ?? (isEvent ? from : null),
          tone: tones[e.kind],
        };
      })}
    />
  );
}
