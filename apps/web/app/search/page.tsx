import type { Metadata } from "next";
import Link from "next/link";
import { Landmark, Swords, Users } from "lucide-react";
import { FilterChips } from "@/components/FilterChips";
import { PageHeader } from "@/components/PageHeader";
import { SearchBox } from "@/components/SearchBox";
import { Empty } from "@/components/Section";
import { StarterLinks } from "@/components/StarterLinks";
import { TimelineList } from "@/components/TimelineList";
import { apiGet } from "@/lib/api";
import { searchKindLabels } from "@/lib/labels";
import type { SearchResult, TimelineEntry } from "@/lib/types";

const kindIcons = { person: Users, polity: Landmark, event: Swords } as const;

type Related = {
  year: number | null;
  entries: TimelineEntry[];
  similar: { kind: SearchResult["kind"]; slug: string; name: string }[];
};

export const metadata: Metadata = {
  title: "Tìm kiếm",
  // Result pages depend on the query string; they should not be listed as pages of their own.
  robots: { index: false },
  description:
    "Tìm nhân vật, chính thể hoặc sự kiện trong lịch sử thế giới theo tên, không cần gõ dấu.",
};

type Props = { searchParams: Promise<{ q?: string; kind?: string }> };

export default async function SearchPage({ searchParams }: Props) {
  const { q = "", kind } = await searchParams;
  let results: SearchResult[] = [];
  let related: Related = { year: null, entries: [], similar: [] };
  let failed = false;
  if (q.trim()) {
    try {
      results = await apiGet<SearchResult[]>(`/search?q=${encodeURIComponent(q)}`, { fresh: true });
      // A typed year lists what happened then; an empty result offers near matches instead.
      related = await apiGet<Related>(
        `/search/related?q=${encodeURIComponent(q)}${results.length === 0 ? "&similar=1" : ""}`,
        { fresh: true },
      );
    } catch {
      failed = true;
    }
  }
  const kinds = Object.entries(searchKindLabels)
    .map(([code, label]) => ({ code, label, count: results.filter((r) => r.kind === code).length }))
    .filter((k) => k.count > 0);
  // An unknown or now empty kind shows everything rather than nothing.
  const activeKind = kinds.some((k) => k.code === kind) ? kind : undefined;
  const shown = activeKind ? results.filter((r) => r.kind === activeKind) : results;
  const hrefFor = (code?: string) =>
    `/search?${new URLSearchParams({ q, ...(code ? { kind: code } : {}) })}`;
  const yearLabel =
    related.year === null ? "" : related.year < 0 ? `${-related.year} TCN` : `${related.year}`;

  return (
    <>
      <PageHeader title={q.trim() ? `Kết quả cho “${q}”` : "Tìm kiếm"} />
      <div className="mt-6 max-w-2xl">
        <SearchBox key={q} size="lg" defaultValue={q} autoFocus={!q.trim()} />
        <p className="text-muted-foreground mt-2 text-sm">
          Tìm theo mọi tên gọi, không cần gõ dấu. Gõ một năm như 1428 để xem chuyện xảy ra năm đó.
        </p>
      </div>
      {kinds.length > 1 && (
        <FilterChips
          label="Lọc theo loại"
          items={[
            {
              key: "all",
              label: "Tất cả",
              href: hrefFor(),
              count: results.length,
              active: !activeKind,
            },
            ...kinds.map((k) => ({
              key: k.code,
              label: k.label,
              href: hrefFor(k.code),
              count: k.count,
              active: k.code === activeKind,
            })),
          ]}
        />
      )}
      <div className="mt-6">
        {!q.trim() ? (
          <StarterLinks hrefFor={(slug) => `/person/${slug}`} />
        ) : failed ? (
          <Empty>Không tìm kiếm được lúc này, bạn thử lại sau ít giây.</Empty>
        ) : results.length === 0 && related.entries.length === 0 ? (
          <>
            <Empty>Không tìm thấy kết quả nào cho “{q}”.</Empty>
            {related.similar.length > 0 && (
              <section aria-labelledby="similar-title" className="mt-4">
                <h2 id="similar-title" className="mb-3 text-lg">
                  Có phải bạn muốn tìm
                </h2>
                <ul className="flex flex-wrap gap-2">
                  {related.similar.map((r) => (
                    <li key={`${r.kind}-${r.slug}`}>
                      <Link
                        href={`/${r.kind}/${r.slug}`}
                        className="bg-card hover:text-foreground inline-flex min-h-9 items-center rounded-full border px-4 text-sm"
                      >
                        {r.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        ) : (
          <>
            {related.entries.length > 0 && (
              <section aria-labelledby="year-title" className="mb-10">
                <h2 id="year-title" className="mb-4 text-lg">
                  Năm {yearLabel}
                </h2>
                <TimelineList entries={related.entries} />
              </section>
            )}
            {shown.length > 0 && (
              <ul className="grid gap-x-10 border-t md:grid-cols-2">
                {shown.map((r) => {
                  const Icon = kindIcons[r.kind];
                  return (
                    <li key={`${r.kind}-${r.slug}`} className="border-b">
                      <Link
                        href={`/${r.kind}/${r.slug}`}
                        className="text-foreground group flex min-h-14 items-center gap-3.5 py-2.5 no-underline hover:no-underline"
                      >
                        <Icon className="text-primary size-5 shrink-0" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="group-hover:text-primary block font-semibold">
                            {r.name}
                          </span>
                          {r.matched !== r.name && (
                            <span className="text-muted-foreground block text-sm">
                              Còn gọi là {r.matched}
                            </span>
                          )}
                        </span>
                        <span className="text-muted-foreground text-sm">
                          {searchKindLabels[r.kind]}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </>
  );
}
