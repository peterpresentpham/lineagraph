import Link from "next/link";
import { cn } from "@lineagraph/ui";
import { confidenceLabels, dateKey, variantLabels } from "@/lib/labels";
import { order } from "@/lib/motion";
import type { NodeRelation } from "@/lib/types";

const FAMILY_TYPES = ["child_of", "spouse_of", "parent_of"];
export const isFamily = (r: NodeRelation) => FAMILY_TYPES.includes(r.type);

type Props = {
  name: string;
  /** Set when the drawing is not on the person's own page. */
  href?: string;
  span?: string;
  relations: NodeRelation[];
  /** Most children to draw; the rest are counted. */
  maxChildren?: number;
};

/** A person between their parents and their children, drawn as a small family tree. */
export function Lineage({ name, href, span, relations, maxChildren = Infinity }: Props) {
  const byDate = (a: NodeRelation, b: NodeRelation) =>
    (dateKey(a.start) ?? Infinity) - (dateKey(b.start) ?? Infinity);
  const parents = relations.filter((r) => r.type === "child_of");
  const spouses = relations.filter((r) => r.type === "spouse_of").sort(byDate);
  const children = relations.filter((r) => r.type === "parent_of").sort(byDate);
  const shown = children.slice(0, maxChildren);

  const self = (
    <>
      <span className="block font-serif text-xl font-semibold leading-tight">{name}</span>
      {span && <span className="mt-0.5 block text-sm opacity-85">{span}</span>}
    </>
  );
  const selfClass =
    "bg-primary text-primary-foreground block rounded-lg px-5 py-3 text-center no-underline";

  return (
    <div className="flex flex-col items-center">
      {parents.length > 0 && (
        <>
          <GroupLabel>Cha mẹ</GroupLabel>
          <Row items={parents} side="below" from={0} />
          <Stem at={3} />
        </>
      )}
      {href ? (
        <Link href={href} className={cn(selfClass, "hover:underline")} data-reveal style={order(5)}>
          {self}
        </Link>
      ) : (
        <div className={selfClass} data-reveal style={order(5)}>
          {self}
        </div>
      )}
      {spouses.length > 0 && (
        <div className="mt-3 flex flex-col items-center">
          <GroupLabel>{spouses.length > 1 ? "Vợ / chồng, theo thứ tự" : "Vợ / chồng"}</GroupLabel>
          <ol className="flex flex-wrap justify-center gap-2">
            {spouses.map((r) => (
              <li key={r.id}>
                <Kin relation={r} />
              </li>
            ))}
          </ol>
        </div>
      )}
      {shown.length > 0 && (
        <>
          <Stem at={6} />
          <Row items={shown} side="above" from={8} />
          <GroupLabel below>
            Con{children.length > shown.length && ` (còn ${children.length - shown.length} người)`}
          </GroupLabel>
        </>
      )}
    </div>
  );
}

type StemProps = { at: number };

const Stem = ({ at }: StemProps) => (
  <span
    className="bg-muted-foreground/60 h-5 w-px"
    data-reveal="draw"
    style={order(at)}
    aria-hidden
  />
);

type GroupLabelProps = { children: React.ReactNode; below?: boolean };

function GroupLabel({ children, below }: GroupLabelProps) {
  return (
    <h3
      className={cn(
        // Its own ground, to stay readable over the drum on the home page.
        "text-muted-foreground bg-background rounded-sm px-2 font-sans text-sm font-normal",
        below ? "mt-2" : "mb-2",
      )}
    >
      {children}
    </h3>
  );
}

type RowProps = {
  items: NodeRelation[];
  /** Where the connecting line runs, seen from the row. */
  side: "above" | "below";
  /** Turn of the first entry when the tree draws itself. */
  from: number;
};

// Siblings hang from one shared line: each entry draws its half of the line and its own stem. That
// only works on a single row, so a group too big for the width is a plain cluster under the stem.
function Row({ items, side, from }: RowProps) {
  const edge = side === "above" ? "before:top-0 after:top-0" : "before:bottom-0 after:bottom-0";
  if (items.length > 4) {
    return (
      <ol className="flex max-w-2xl flex-wrap justify-center gap-2">
        {items.map((r, i) => (
          <li key={r.id} data-reveal style={order(from + i)}>
            <Kin relation={r} />
          </li>
        ))}
      </ol>
    );
  }
  return (
    <ol className="flex flex-wrap justify-center">
      {items.map((r, i) => (
        <li
          key={r.id}
          data-reveal
          style={order(from + i)}
          className={cn(
            "before:bg-muted-foreground/60 after:bg-muted-foreground/60 relative flex justify-center px-1 before:absolute before:inset-x-0 before:h-px after:absolute after:left-1/2 after:h-4 after:w-px first:before:left-1/2 last:before:right-1/2 only:before:hidden",
            edge,
            side === "above" ? "pt-4" : "pb-4",
            items.length > 2 && "max-sm:py-1 max-sm:before:hidden max-sm:after:hidden",
          )}
        >
          <Kin relation={r} />
        </li>
      ))}
    </ol>
  );
}

type KinProps = { relation: NodeRelation };

function Kin({ relation: r }: KinProps) {
  const facts = [
    r.variant && r.variant !== "biological" ? variantLabels[r.variant] : null,
    r.label,
    r.start || r.end ? `${r.start?.label ?? "?"} – ${r.end?.label ?? "?"}` : null,
    r.disputed ? "còn tranh cãi" : null,
    r.confidence != null && r.confidence <= 2 ? confidenceLabels[r.confidence] : null,
  ].filter(Boolean);
  return (
    <Link
      href={`/${r.other.kind}/${r.other.slug}`}
      className="bg-card text-foreground hover:border-primary block max-w-56 rounded-md border px-3 py-2 text-center no-underline transition-colors hover:no-underline"
    >
      <span className="block font-medium leading-snug">{r.other.name}</span>
      {facts.length > 0 && (
        <span className="text-muted-foreground block text-xs">{facts.join(" · ")}</span>
      )}
    </Link>
  );
}
