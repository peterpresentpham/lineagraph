import Link from "next/link";
import { ArrowLeft, ArrowRight, History, Landmark, Swords, Users } from "lucide-react";
import { Section } from "@/components/Section";
import { apiGet, getLabels } from "@/lib/api";
import { yearSpan } from "@/lib/labels";
import type { NodeRelation, ReadNextData, ReadRef } from "@/lib/types";

type Props = {
  slug: string;
  kind: "person" | "polity" | "event";
  /** The subject's own relationships, read for who comes before and after it. */
  relations?: NodeRelation[];
};

// Relationship types that say who came before or after, as seen from the subject's page.
const NEXT_TYPES = new Set(["predecessor_of", "succeeded_by"]);
const PREVIOUS_TYPES = new Set(["successor_of", "succeeds"]);

export const isSuccession = (r: NodeRelation) =>
  NEXT_TYPES.has(r.type) || PREVIOUS_TYPES.has(r.type);

const kindIcon = { person: Users, polity: Landmark, event: Swords } as const;
const kindHref = { person: "person", polity: "polity", event: "event" } as const;

const spanOf = (r: ReadRef) =>
  r.kind === "event" ? (r.start?.label ?? "") : yearSpan(r.start, r.end);

/** "Đọc tiếp": where to go from this page, so one visit can turn into several. */
export async function ReadNext({ slug, kind, relations = [] }: Props) {
  const [data, offices] = await Promise.all([
    apiGet<ReadNextData>(`/nodes/${slug}/read-next`).catch(() => null),
    getLabels("office_type").catch(() => ({}) as Record<string, string>),
  ]);
  const successors = relations.filter((r) => NEXT_TYPES.has(r.type));
  const predecessors = relations.filter((r) => PREVIOUS_TYPES.has(r.type));
  const contemporaries = data?.contemporaries ?? [];
  const samePolity = data?.samePolity ?? [];

  // Nothing to suggest: no heading over an empty space.
  if (successors.length + predecessors.length + contemporaries.length + samePolity.length === 0) {
    return null;
  }

  return (
    <Section title="Đọc tiếp" id="doc-tiep">
      {(successors.length > 0 || predecessors.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {predecessors.map((r) => (
            <StepCard
              key={r.id}
              direction="back"
              label={kind === "polity" ? "Kế tục chính thể" : "Người tiền nhiệm"}
              node={r.other}
            />
          ))}
          {successors.map((r) => (
            <StepCard
              key={r.id}
              direction="forward"
              label={kind === "polity" ? "Được kế tục bởi" : "Người kế vị"}
              node={r.other}
            />
          ))}
        </div>
      )}

      {samePolity.map((group) => (
        <div key={group.polity.slug} className="mt-6">
          <h3 className="mb-3 flex items-center gap-2 text-base">
            <Landmark className="text-muted-foreground size-4" aria-hidden />
            Cùng triều đại: <Link href={`/polity/${group.polity.slug}`}>{group.polity.name}</Link>
          </h3>
          <RefGrid refs={group.people} note={(r) => (r.detail ? offices[r.detail] : undefined)} />
        </div>
      ))}

      {contemporaries.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-3 flex items-center gap-2 text-base">
            <History className="text-muted-foreground size-4" aria-hidden />
            Cùng thời
          </h3>
          <RefGrid refs={contemporaries} withKind />
        </div>
      )}
    </Section>
  );
}

type StepCardProps = {
  direction: "back" | "forward";
  label: string;
  node: { slug: string; name: string; kind: "person" | "polity" };
};

function StepCard({ direction, label, node }: StepCardProps) {
  const Arrow = direction === "back" ? ArrowLeft : ArrowRight;
  return (
    <Link
      href={`/${kindHref[node.kind]}/${node.slug}`}
      className="surface-interactive group flex items-center justify-between gap-3 p-4 no-underline"
    >
      <span className={direction === "back" ? "order-2 text-right" : ""}>
        <span className="text-muted-foreground block text-sm">{label}</span>
        <span className="text-foreground block font-serif text-lg font-semibold">{node.name}</span>
      </span>
      <Arrow
        className="text-primary size-5 shrink-0 transition-transform group-hover:translate-x-1"
        aria-hidden
      />
    </Link>
  );
}

type RefGridProps = {
  refs: ReadRef[];
  /** Show a small icon for what each entry is (people, events and polities are mixed). */
  withKind?: boolean;
  note?: (ref: ReadRef) => string | undefined;
};

function RefGrid({ refs, withKind, note }: RefGridProps) {
  return (
    <ul className="grid grid-cols-2 gap-2 xl:grid-cols-3">
      {refs.map((r) => {
        const Icon = kindIcon[r.kind];
        const span = spanOf(r);
        const extra = note?.(r);
        return (
          <li key={`${r.kind}-${r.slug}`}>
            <Link
              href={`/${kindHref[r.kind]}/${r.slug}`}
              className="surface-interactive flex items-center gap-3 p-3 no-underline"
            >
              {withKind && <Icon className="text-muted-foreground size-4 shrink-0" aria-hidden />}
              <span className="min-w-0">
                <span className="text-foreground block truncate font-medium">{r.name}</span>
                <span className="text-muted-foreground block truncate text-xs">
                  {[extra, span].filter(Boolean).join(" · ")}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
