import type { Metadata } from "next";
import { Network, History } from "lucide-react";
import { CitationList } from "@/components/CitationList";
import { DetailPage } from "@/components/DetailPage";
import { EntityEgoGraph } from "@/components/EntityEgoGraph";
import { EventCard } from "@/components/EventCard";
import { JsonLd } from "@/components/JsonLd";
import { durationLabel } from "@/components/PolityChart";
import { ReadNext } from "@/components/ReadNext";
import { RelationCompare } from "@/components/RelationCompare";
import { Attributes, RelationList } from "@/components/RelationList";
import { Empty, Section } from "@/components/Section";
import { SpanChart } from "@/components/SpanChart";
import { apiGet, getLabels } from "@/lib/api";
import { centuryLabel, centuryOf, lifeSpan, yearSpan } from "@/lib/labels";
import { recordOpenGraph } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { breadcrumbData, isoDate } from "@/lib/structuredData";
import type { Citation, EventSummary, PolityDetail } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const polity = await apiGet<PolityDetail>(`/polities/${(await params).slug}`);
  const description = polity.summary ?? `${polity.name} trong lịch sử thế giới.`;
  return {
    title: polity.name,
    description,
    alternates: { canonical: `/polity/${polity.slug}` },
    openGraph: {
      ...recordOpenGraph({ title: polity.name, description, path: `/polity/${polity.slug}` }),
      type: "website",
    },
    twitter: { title: polity.name, description },
  };
}

export default async function PolityPage({ params }: Props) {
  const { slug } = await params;
  const polity = await apiGet<PolityDetail>(`/polities/${slug}`);
  const [citations, events, typeLabels, offices, modes] = await Promise.all([
    apiGet<Citation[]>(`/citations?subjectTable=polity&subjectId=${polity.id}`),
    apiGet<{ items: EventSummary[] }>(`/events?node=${polity.id}&limit=50`),
    getLabels("polity_type"),
    getLabels("office_type"),
    getLabels("succession_mode"),
  ]);
  const otherNames = polity.names.filter((n) => !n.isPrimary);

  const century = polity.started ? centuryOf(polity.started.year) : null;
  // Nearly every row holds the same office, so it is said once above the chart.
  const officeCounts = new Map<string, number>();
  for (const t of polity.tenures) {
    officeCounts.set(t.officeType, (officeCounts.get(t.officeType) ?? 0) + 1);
  }
  const mainOffice = [...officeCounts].sort((a, b) => b[1] - a[1])[0]?.[0];
  const contents = [
    { id: "nguoi-giu-chuc", label: "Người giữ chức vụ" },
    polity.body && { id: "lich-su", label: "Lịch sử" },
    events.items.length > 0 && { id: "su-kien", label: "Sự kiện liên quan" },
    { id: "quan-he", label: "Quan hệ" },
    citations.length > 0 && { id: "nguon", label: "Nguồn tư liệu" },
  ].filter((c) => !!c);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: polity.name,
          alternateName: otherNames.map((n) => n.name),
          description: polity.summary ?? undefined,
          foundingDate: isoDate(polity.started) ?? undefined,
          dissolutionDate: isoDate(polity.ended) ?? undefined,
        }}
      />
      <JsonLd
        data={breadcrumbData(SITE_URL, [
          { name: "Chính thể", path: "/polities" },
          { name: polity.name, path: `/polity/${polity.slug}` },
        ])}
      />
      <DetailPage
        parent={{ href: "/polities", label: "Chính thể" }}
        title={polity.name}
        dates={lifeSpan(polity.started, polity.ended) || "Chưa rõ thời gian"}
        lead={polity.summary}
        path={`/polity/${polity.slug}`}
        contents={contents}
        facts={[
          { label: "Loại", value: typeLabels[polity.polityType] ?? polity.polityType },
          { label: "Tồn tại", value: durationLabel(polity) },
          { label: "Tên khác", value: otherNames.map((n) => n.name).join(", ") },
          { label: "Lượt giữ chức", value: polity.tenures.length || null },
        ]}
        actions={[
          {
            href: `/graph?node=${encodeURIComponent(slug)}`,
            label: "Sơ đồ quan hệ",
            icon: Network,
          },
          ...(century !== null
            ? [{ href: `/timeline?c=${century}`, label: centuryLabel(century), icon: History }]
            : []),
        ]}
      >
        <Section
          title="Những người giữ chức vụ"
          id="nguoi-giu-chuc"
          description={
            mainOffice
              ? `Mỗi thanh là thời gian tại vị. Chức vụ là ${(offices[mainOffice] ?? mainOffice).toLowerCase()}, trừ khi ghi khác.`
              : undefined
          }
        >
          {polity.tenures.length === 0 ? (
            <Empty>Chưa có dữ liệu.</Empty>
          ) : (
            <SpanChart
              rows={polity.tenures.map((t) => ({
                key: t.id,
                href: `/person/${t.person.slug}`,
                title: t.person.name,
                index: t.seq,
                meta: [
                  t.officeType !== mainOffice && (offices[t.officeType] ?? t.officeType),
                  t.successionMode && (modes[t.successionMode] ?? t.successionMode),
                  t.eras.length > 0 && `Niên hiệu ${t.eras.join(", ")}`,
                  t.state === "alternative" && "Phiên bản khác",
                  t.disputed && "Còn tranh cãi",
                ]
                  .filter(Boolean)
                  .join(" · "),
                years: yearSpan(t.start, t.end) || "Chưa rõ",
                from: t.start?.year ?? t.end?.year ?? null,
                to: t.end?.year ?? null,
                tone: t.seq == null ? "info" : "primary",
              }))}
            />
          )}
        </Section>

        {polity.body && (
          <Section title="Lịch sử" id="lich-su">
            <p className="max-w-prose-page whitespace-pre-line leading-relaxed">{polity.body}</p>
          </Section>
        )}

        {polity.attributes.length > 0 && (
          <Section title="Thông tin">
            <Attributes items={polity.attributes} />
          </Section>
        )}

        {events.items.length > 0 && (
          <Section title="Sự kiện liên quan" id="su-kien">
            <div className="grid gap-3 sm:grid-cols-2">
              {events.items.map((e) => (
                <EventCard key={e.id} event={e} />
              ))}
            </div>
          </Section>
        )}

        <Section title="Quan hệ" id="quan-he">
          <div className="flex flex-col gap-6">
            {polity.relations.length > 0 && <RelationList relations={polity.relations} />}
            <EntityEgoGraph slug={polity.slug} height={560} />
            <RelationCompare subjectSlug={polity.slug} subjectName={polity.name} />
          </div>
        </Section>

        {citations.length > 0 && (
          <Section title="Nguồn tư liệu" id="nguon">
            <CitationList citations={citations} />
          </Section>
        )}

        <ReadNext slug={polity.slug} kind="polity" relations={polity.relations} />
      </DetailPage>
    </>
  );
}
