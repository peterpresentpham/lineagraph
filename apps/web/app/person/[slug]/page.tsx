import type { Metadata } from "next";
import Link from "next/link";
import { GitFork, History, Network } from "lucide-react";
import { Badge } from "@lineagraph/ui";
import { CitationList } from "@/components/CitationList";
import { DetailPage } from "@/components/DetailPage";
import { EntityEgoGraph } from "@/components/EntityEgoGraph";
import { EventCard } from "@/components/EventCard";
import { JsonLd } from "@/components/JsonLd";
import { LifeTimeline, type TimelineItem } from "@/components/LifeTimeline";
import { Lineage, isFamily } from "@/components/Lineage";
import { PersonCard } from "@/components/PersonCard";
import { ReadNext, isSuccession } from "@/components/ReadNext";
import { RelationCompare } from "@/components/RelationCompare";
import { Attributes, RelationList } from "@/components/RelationList";
import { Section } from "@/components/Section";
import { apiGet, getLabels } from "@/lib/api";
import {
  ageAtDeath,
  centuryLabel,
  centuryOf,
  dateKey,
  historicityLabels,
  lifeSpan,
  sexLabels,
  yearSpan,
} from "@/lib/labels";
import { recordOpenGraph } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { breadcrumbData, isoDate } from "@/lib/structuredData";
import type { Citation, EventSummary, PersonDetail } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const person = await apiGet<PersonDetail>(`/persons/${(await params).slug}`);
  const description = person.summary ?? `${person.name} trong phả hệ lịch sử thế giới.`;
  return {
    title: person.name,
    description,
    alternates: { canonical: `/person/${person.slug}` },
    openGraph: {
      ...recordOpenGraph({ title: person.name, description, path: `/person/${person.slug}` }),
      type: "profile",
    },
    twitter: { title: person.name, description },
  };
}

export default async function PersonPage({ params }: Props) {
  const { slug } = await params;
  const person = await apiGet<PersonDetail>(`/persons/${slug}`);
  const [citations, events, nameKinds, offices] = await Promise.all([
    apiGet<Citation[]>(`/citations?subjectTable=person&subjectId=${person.id}`),
    apiGet<{ items: EventSummary[] }>(`/events?node=${person.id}&limit=50`),
    getLabels("name_kind"),
    getLabels("office_type"),
  ]);
  const otherNames = person.names.filter((n) => !n.isPrimary);

  // The life in order: birth, offices and events that have a date, death. Undated ones stay in
  // their own sections below.
  const life: TimelineItem[] = [
    ...(person.birth
      ? [{ date: person.birth, title: "Sinh", detail: person.birthPlace?.name }]
      : []),
    ...person.tenures
      .filter((t) => t.start && t.state === "accepted")
      .map((t): TimelineItem => ({
        date: t.start,
        title: offices[t.officeType] ?? t.officeType,
        detail: [
          t.polity?.name,
          t.end ? `đến ${t.end.label}` : null,
          t.disputed ? "còn tranh cãi" : null,
        ]
          .filter(Boolean)
          .join(" · "),
        href: t.polity?.slug ? `/polity/${t.polity.slug}` : undefined,
      })),
    ...events.items
      .filter((e) => e.start)
      .map((e): TimelineItem => ({
        date: e.start,
        title: e.name,
        detail: [e.eventTypeLabel, e.place?.name].filter(Boolean).join(" · "),
        href: `/event/${e.slug}`,
      })),
    ...(person.death
      ? [{ date: person.death, title: "Mất", detail: person.deathPlace?.name }]
      : []),
  ].sort((a, b) => (dateKey(a.date) ?? 0) - (dateKey(b.date) ?? 0));

  const showLife = life.length >= 2;
  // Offices already told by the life line are not listed twice.
  const offLine = person.tenures.filter((t) => !showLife || !t.start || t.state !== "accepted");
  const hasFamily = person.relations.some(isFamily);
  // Family is drawn at the top and succession has its own cards at the end; they come back in this
  // list only when there is something more to read.
  const relations = person.relations.filter(
    (r) => (!isFamily(r) && !isSuccession(r)) || r.note || r.disputed,
  );
  const century = person.birth ? centuryOf(person.birth.year) : null;
  const officeNames = [
    ...new Set(
      person.tenures
        .filter((t) => t.state === "accepted")
        .map((t) => offices[t.officeType] ?? t.officeType),
    ),
  ];
  const polities = new Map(
    person.tenures.flatMap((t) => (t.polity?.slug ? [[t.polity.slug, t.polity.name]] : [])),
  );

  const contents = [
    hasFamily && { id: "gia-dinh", label: "Gia đình" },
    showLife && { id: "dong-doi", label: "Dòng đời" },
    person.body && { id: "tieu-su", label: "Tiểu sử" },
    offLine.length > 0 && { id: "chuc-vu", label: "Chức vụ" },
    events.items.length > 0 && { id: "su-kien", label: "Sự kiện tham gia" },
    { id: "quan-he", label: "Quan hệ" },
    citations.length > 0 && { id: "nguon", label: "Nguồn tư liệu" },
  ].filter((c) => !!c);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Person",
          name: person.name,
          alternateName: otherNames.map((n) => n.name),
          description: person.summary ?? undefined,
          gender: person.sex === "male" ? "Male" : person.sex === "female" ? "Female" : undefined,
          birthDate: isoDate(person.birth) ?? undefined,
          deathDate: isoDate(person.death) ?? undefined,
        }}
      />
      <JsonLd
        data={breadcrumbData(SITE_URL, [
          { name: "Nhân vật", path: "/persons" },
          { name: person.name, path: `/person/${person.slug}` },
        ])}
      />
      <DetailPage
        parent={{ href: "/persons", label: "Nhân vật" }}
        title={person.name}
        dates={lifeSpan(person.birth, person.death) || "Chưa rõ năm sinh, năm mất"}
        lead={person.summary}
        path={`/person/${person.slug}`}
        contents={contents}
        facts={[
          {
            label: "Tên khác",
            value: otherNames.length > 0 && (
              <ul>
                {otherNames.map((n, i) => (
                  <li key={i}>
                    {n.name}{" "}
                    <span className="text-muted-foreground font-normal">
                      ({nameKinds[n.kind] ?? n.kind})
                    </span>
                  </li>
                ))}
              </ul>
            ),
          },
          { label: "Chức vụ", value: officeNames.join(", ") },
          {
            label: "Chính thể",
            value: polities.size > 0 && (
              <ul>
                {[...polities].map(([politySlug, name]) => (
                  <li key={politySlug}>
                    <Link href={`/polity/${politySlug}`} className="underline decoration-1">
                      {name}
                    </Link>
                  </li>
                ))}
              </ul>
            ),
          },
          { label: "Nơi sinh", value: person.birthPlace?.name },
          { label: "Nơi mất", value: person.deathPlace?.name },
          { label: "Tuổi khi mất", value: ageAtDeath(person.birth, person.death) },
          { label: "Giới tính", value: person.sex !== "unknown" && sexLabels[person.sex] },
          { label: "Tính xác thực", value: historicityLabels[person.historicity] },
        ]}
        actions={[
          ...(hasFamily
            ? [{ href: `/tree/${encodeURIComponent(slug)}`, label: "Cây gia phả", icon: GitFork }]
            : []),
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
        {hasFamily && (
          <Section title="Gia đình" id="gia-dinh">
            <Lineage
              name={person.name}
              span={yearSpan(person.birth, person.death)}
              relations={person.relations}
            />
            {person.siblings.length > 0 && (
              <>
                <h3 className="mb-3 mt-8">Anh chị em</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {person.siblings.map((p) => (
                    <PersonCard key={p.id} person={p} />
                  ))}
                </div>
              </>
            )}
          </Section>
        )}

        {showLife && (
          <Section title="Dòng đời" id="dong-doi">
            <LifeTimeline items={life} />
          </Section>
        )}

        {person.body && (
          <Section title="Tiểu sử" id="tieu-su">
            <p className="max-w-prose-page whitespace-pre-line leading-relaxed">{person.body}</p>
          </Section>
        )}

        {person.attributes.length > 0 && (
          <Section title="Thông tin">
            <Attributes items={person.attributes} />
          </Section>
        )}

        {offLine.length > 0 && (
          <Section title="Chức vụ" id="chuc-vu">
            <ul className="border-t">
              {offLine.map((t) => (
                <li
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b py-3"
                >
                  <span>
                    <b className="font-semibold">{offices[t.officeType] ?? t.officeType}</b>
                    {t.polity?.slug && (
                      <>
                        {", "}
                        <Link href={`/polity/${t.polity.slug}`}>{t.polity.name}</Link>
                      </>
                    )}
                  </span>
                  <span className="text-muted-foreground flex items-center gap-2 text-sm">
                    {t.state === "alternative" && <Badge variant="neutral">Phiên bản khác</Badge>}
                    {t.disputed && <Badge variant="warning">Còn tranh cãi</Badge>}
                    {t.start || t.end
                      ? `${t.start?.label ?? "?"} – ${t.end?.label ?? "?"}`
                      : "Chưa rõ thời gian"}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {events.items.length > 0 && (
          <Section title="Sự kiện tham gia" id="su-kien">
            <div className="grid gap-3 sm:grid-cols-2">
              {events.items.map((e) => (
                <EventCard key={e.id} event={e} />
              ))}
            </div>
          </Section>
        )}

        <Section title="Quan hệ" id="quan-he">
          <div className="flex flex-col gap-6">
            {relations.length > 0 && <RelationList relations={relations} />}
            <EntityEgoGraph slug={person.slug} />
            <RelationCompare subjectSlug={person.slug} subjectName={person.name} />
          </div>
        </Section>

        {citations.length > 0 && (
          <Section title="Nguồn tư liệu" id="nguon">
            <CitationList citations={citations} />
          </Section>
        )}

        <ReadNext slug={person.slug} kind="person" relations={person.relations} />
      </DetailPage>
    </>
  );
}
