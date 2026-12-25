import { SpanChart } from "@/components/SpanChart";
import { yearSpan } from "@/lib/labels";
import type { PolitySummary } from "@/lib/types";

type Props = { polities: PolitySummary[]; typeLabels: Record<string, string> };

/** How long a polity lasted: "361 năm", or null when an end is unknown. */
export function durationLabel(polity: Pick<PolitySummary, "started" | "ended">) {
  const { started, ended } = polity;
  if (!started || !ended) return null;
  // There is no year 0 between 1 BCE and 1 CE.
  const years = ended.year - started.year - (started.year < 0 && ended.year > 0 ? 1 : 0);
  if (years <= 0) return null;
  return `${started.approximate || ended.approximate ? "khoảng " : ""}${years} năm`;
}

/** Polities on one time axis: who came before whom, who overlapped, who lasted longest. */
export function PolityChart({ polities, typeLabels }: Props) {
  return (
    <SpanChart
      rows={polities.map((p) => ({
        key: p.id,
        href: `/polity/${p.slug}`,
        title: p.name,
        meta: [typeLabels[p.polityType] ?? p.polityType, durationLabel(p)]
          .filter(Boolean)
          .join(" · "),
        years: yearSpan(p.started, p.ended) || "Chưa rõ",
        from: p.started?.year ?? p.ended?.year ?? null,
        to: p.ended?.year ?? null,
      }))}
    />
  );
}
