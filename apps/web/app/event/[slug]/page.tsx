import type { Metadata } from "next";
import Link from "next/link";
import { History } from "lucide-react";
import { Badge } from "@lineagraph/ui";
import { CitationList } from "@/components/CitationList";
import { DetailPage } from "@/components/DetailPage";
import { EventCard, eventDates } from "@/components/EventCard";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumbData, isoDate } from "@/lib/structuredData";
import { ReadNext } from "@/components/ReadNext";
import { Section } from "@/components/Section";
import { SITE_URL } from "@/lib/site";
import { apiGet } from "@/lib/api";
import { centuryLabel, centuryOf } from "@/lib/labels";
import { recordOpenGraph } from "@/lib/seo";
import type { Citation, EventDetail } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = await apiGet<EventDetail>(`/events/${(await params).slug}`);
  const description =
    event.summary ?? `${event.name} (${event.eventTypeLabel}) trong lịch sử thế giới.`;
  return {
    title: event.name,
    description,
    alternates: { canonical: `/event/${event.slug}` },
    openGraph: {
      ...recordOpenGraph({ title: event.name, description, path: `/event/${event.slug}` }),
      type: "website",
    },
    twitter: { title: event.name, description },
  };
}

export default async function EventPage({ params }: Props) {
  const { slug } = await params;
  const event = await apiGet<EventDetail>(`/events/${slug}`);
  const citations = await apiGet<Citation[]>(`/citations?subjectTable=event&subjectId=${event.id}`);

  // The sides of a war or treaty, in order; participants without a side come last.
  const sides = new Map<number | null, EventDetail["participants"]>();
  for (const p of event.participants) sides.set(p.side, [...(sides.get(p.side) ?? []), p]);
  const orderedSides = [...sides.entries()].sort(([a], [b]) => (a ?? Infinity) - (b ?? Infinity));
  // One side alone (the other is not in the data) is not worth calling "Phe 1".
  const hasSides = orderedSides.filter(([side]) => side !== null).length > 1;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Event",
          name: event.name,
          description: event.summary ?? undefined,
          startDate: isoDate(event.start) ?? undefined,
          endDate: isoDate(event.end) ?? undefined,
          location: event.place ? { "@type": "Place", name: event.place.name } : undefined,
        }}
      />
      <JsonLd
        data={breadcrumbData(SITE_URL, [
          { name: "Sự kiện", path: "/events" },
          { name: event.name, path: `/event/${event.slug}` },
        ])}
      />
      <DetailPage
        parent={{ href: "/events", label: "Sự kiện" }}
        title={event.name}
        dates={eventDates(event)}
        lead={event.summary}
        path={`/event/${event.slug}`}
        contents={[]}
        facts={[
          { label: "Loại", value: event.eventTypeLabel },
          { label: "Địa điểm", value: event.place?.name },
          {
            label: "Thuộc",
            value: event.parent && (
              <Link href={`/event/${event.parent.slug}`}>{event.parent.name}</Link>
            ),
          },
        ]}
        actions={
          event.start
            ? [
                {
                  href: `/timeline?c=${centuryOf(event.start.year)}`,
                  label: centuryLabel(centuryOf(event.start.year)),
                  icon: History,
                },
              ]
            : []
        }
      >
        {event.outcome && (
          <Section title="Kết quả">
            <p className="max-w-prose-page leading-relaxed">{event.outcome}</p>
          </Section>
        )}

        {event.participants.length > 0 && (
          <Section title={hasSides ? "Các phe tham gia" : "Người tham gia"}>
            <div
              className={
                hasSides && orderedSides.length > 1 ? "grid gap-5 sm:grid-cols-2" : "grid gap-5"
              }
            >
              {orderedSides.map(([side, list]) => (
                <div key={side ?? "none"}>
                  {hasSides && (
                    <h3 className="text-muted-foreground mb-3 font-sans text-sm font-normal">
                      {side === null ? "Khác" : `Phe ${side}`}
                    </h3>
                  )}
                  <ul className="flex flex-col gap-2">
                    {list.map((p) => (
                      <li key={p.id}>
                        <Link
                          href={`/${p.node.kind}/${p.node.slug}`}
                          className="surface-interactive flex items-center justify-between gap-3 px-4 py-3"
                        >
                          <span className="text-foreground font-semibold">{p.node.name}</span>
                          <Badge variant="info">{p.roleLabel}</Badge>
                        </Link>
                        {p.note && (
                          <p className="text-muted-foreground mt-1 px-1 text-sm">{p.note}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Section>
        )}

        {event.body && (
          <Section title="Diễn biến">
            <p className="max-w-prose-page whitespace-pre-line leading-relaxed">{event.body}</p>
          </Section>
        )}

        {event.children.length > 0 && (
          <Section title="Các sự kiện nhỏ hơn">
            <div className="grid gap-4 sm:grid-cols-2">
              {event.children.map((e) => (
                <EventCard key={e.id} event={e} />
              ))}
            </div>
          </Section>
        )}

        {citations.length > 0 && (
          <Section title="Nguồn tư liệu">
            <CitationList citations={citations} />
          </Section>
        )}

        <ReadNext slug={event.slug} kind="event" />
      </DetailPage>
    </>
  );
}
