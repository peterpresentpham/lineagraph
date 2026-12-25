import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Shuffle } from "lucide-react";
import { BronzeDrum } from "@/components/BronzeDrum";
import { EventCard } from "@/components/EventCard";
import { JsonLd } from "@/components/JsonLd";
import { Lineage, isFamily } from "@/components/Lineage";
import { PersonCard } from "@/components/PersonCard";
import { PolityChart } from "@/components/PolityChart";
import { RelationFinder } from "@/components/RelationFinder";
import { SearchBox } from "@/components/SearchBox";
import { Empty, Section } from "@/components/Section";
import { TodayRow } from "@/components/TodayList";
import { apiGet, getLabels } from "@/lib/api";
import { yearSpan } from "@/lib/labels";
import { order } from "@/lib/motion";
import { nav } from "@/lib/nav";
import { SITE_URL } from "@/lib/site";
import type {
  EventSummary,
  PersonDetail,
  PersonSummary,
  PolitySummary,
  TodayEntry,
} from "@/lib/types";

const PEOPLE_SHOWN = 8;
const tools = nav.filter((item) => ["/tree", "/graph", "/thu-thach"].includes(item.href));

// Reads the API, which is not running while the site is built, so render per request (the fetches
// inside are still cached for a minute, see lib/api.ts).
export const dynamic = "force-dynamic";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  const [polities, notable, events, typeLabels, today] = await Promise.all([
    apiGet<{ items: PolitySummary[]; total: number }>("/polities?limit=24&sort=date"),
    apiGet<{ items: PersonSummary[]; total: number }>("/persons?limit=24&sort=notable"),
    apiGet<{ items: EventSummary[]; total: number }>("/events?limit=6"),
    getLabels("polity_type"),
    apiGet<{ month: number; day: number; entries: TodayEntry[] }>("/today").catch(() => null),
  ]);
  // People with known dates first: a wall of "chưa rõ" says little to a first-time visitor.
  const people = [
    ...notable.items.filter((p) => p.birth),
    ...notable.items.filter((p) => !p.birth),
  ].slice(0, PEOPLE_SHOWN);
  // The family drawn in the hero is a real one, so it doubles as the first thing to click.
  const featured = people[0]
    ? await apiGet<PersonDetail>(`/persons/${people[0].slug}`).catch(() => null)
    : null;
  const suggestions = [...polities.items.slice(0, 2), ...people.slice(0, 2)].map((n) => n.name);
  const counts = [
    [notable.total, "nhân vật"],
    [polities.total, "chính thể"],
    [events.total, "sự kiện"],
  ].filter(([total]) => Number(total) > 0);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "Sử Phả",
          url: SITE_URL,
          inLanguage: "vi",
          potentialAction: {
            "@type": "SearchAction",
            target: `${SITE_URL}/search?q={search_term_string}`,
            "query-input": "required name=search_term_string",
          },
        }}
      />
      <section className="on-lacquer full-bleed relative -mt-8 overflow-hidden md:-mt-12">
        <div className="container-page grid items-center gap-x-14 gap-y-12 py-12 md:py-16 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:py-20">
          <div>
            <h1 className="text-display" data-reveal>
              Mỗi triều đại là một dòng họ, mỗi dòng họ là một câu chuyện
            </h1>
            <p
              className="text-muted-foreground mt-5 max-w-xl text-pretty text-lg"
              data-reveal
              style={order(2)}
            >
              Lần theo ai là cha của ai, ai kế vị ai, và hai người có họ hàng thế nào.
              {counts.length > 0 &&
                ` Hiện có ${counts.map(([total, label]) => `${total} ${label}`).join(", ")}.`}
            </p>
            <div className="relative z-10 mt-8 max-w-xl" data-reveal style={order(4)}>
              <SearchBox size="lg" />
            </div>
            <div
              className="mt-4 flex flex-wrap items-center gap-x-5 text-[0.9375rem]"
              data-reveal
              style={order(5)}
            >
              {suggestions.map((q) => (
                <Link
                  key={q}
                  href={`/search?q=${encodeURIComponent(q)}`}
                  className="text-foreground inline-flex min-h-10 items-center underline decoration-1"
                >
                  {q}
                </Link>
              ))}
              {/* A plain link on purpose: it is a redirect, which must not be prefetched. */}
              <a
                href="/ngau-nhien"
                className="inline-flex min-h-10 items-center gap-1.5 font-medium"
              >
                <Shuffle className="size-4" aria-hidden /> Xem ngẫu nhiên
              </a>
            </div>
          </div>
          {featured?.relations.some(isFamily) && (
            <div className="relative grid min-h-96 place-items-center">
              <BronzeDrum className="text-lacquer-accent absolute left-1/2 top-1/2 w-[34rem] -translate-x-1/2 -translate-y-1/2 opacity-30 lg:w-[42rem]" />
              <div className="relative">
                <Lineage
                  name={featured.name}
                  href={`/person/${featured.slug}`}
                  span={yearSpan(featured.birth, featured.death)}
                  relations={featured.relations}
                  maxChildren={4}
                />
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="mt-14 flex flex-col gap-16 md:mt-20 md:gap-20">
        <Section
          large
          title="Hai người này có họ hàng với nhau không?"
          description="Chọn hai nhân vật bất kỳ, Sử Phả tìm đường nối họ với nhau qua các thế hệ."
        >
          <RelationFinder />
        </Section>

        <Section
          large
          title="Triều đại và thế lực"
          description="Mỗi thanh là quãng thời gian tồn tại, vẽ trên cùng một trục năm."
          action={
            polities.total > polities.items.length && (
              <More href="/polities">Tất cả {polities.total} chính thể</More>
            )
          }
        >
          {polities.items.length === 0 ? (
            <Empty>Dữ liệu đang được biên soạn.</Empty>
          ) : (
            <PolityChart polities={polities.items} typeLabels={typeLabels} />
          )}
        </Section>

        <Section
          large
          title="Nhân vật có nhiều quan hệ nhất"
          action={
            notable.total > PEOPLE_SHOWN && (
              <More href="/persons">Tất cả {notable.total} nhân vật</More>
            )
          }
        >
          {people.length === 0 ? (
            <Empty>Dữ liệu đang được biên soạn.</Empty>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {people.map((p, i) => (
                <div key={p.id} className="grid" data-reveal style={order(i % 4)}>
                  <PersonCard person={p} />
                </div>
              ))}
            </div>
          )}
        </Section>

        {today && today.entries.length > 0 && (
          <Section
            large
            title={`Ngày ${today.day} tháng ${today.month} trong lịch sử`}
            action={
              today.entries.length > 4 && (
                <More href="/hom-nay">Tất cả {today.entries.length} mục</More>
              )
            }
          >
            <ul className="grid gap-3 md:grid-cols-2">
              {today.entries.slice(0, 4).map((e) => (
                <TodayRow
                  key={`${e.kind}-${e.slug}-${e.type}`}
                  entry={e}
                  currentYear={new Date().getFullYear()}
                />
              ))}
            </ul>
          </Section>
        )}

        {events.items.length > 0 && (
          <Section
            large
            title="Những dấu mốc"
            action={events.total > 6 && <More href="/events">Tất cả {events.total} sự kiện</More>}
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {events.items.map((e, i) => (
                <div key={e.id} className="grid" data-reveal style={order(i % 3)}>
                  <EventCard event={e} />
                </div>
              ))}
            </div>
          </Section>
        )}

        <Section large title="Cách khác để khám phá">
          <ul className="grid gap-x-10 border-t md:grid-cols-3">
            {tools.map(({ href, icon: Icon, label, hint }) => (
              <li key={href} className="max-md:border-b">
                <Link
                  href={href}
                  className="text-foreground group flex items-center gap-4 py-5 no-underline hover:no-underline"
                >
                  <Icon className="text-primary size-6 shrink-0" aria-hidden />
                  <span className="flex-1">
                    <span className="group-hover:text-primary block font-serif text-lg font-semibold">
                      {label}
                    </span>
                    <span className="text-muted-foreground block text-[0.9375rem]">{hint}</span>
                  </span>
                  <ArrowRight className="text-muted-foreground size-5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  );
}

type MoreProps = { href: string; children: React.ReactNode };

function More({ href, children }: MoreProps) {
  return (
    <Link href={href} className="inline-flex min-h-10 items-center gap-1.5 font-medium">
      {children} <ArrowRight className="size-4" aria-hidden />
    </Link>
  );
}
