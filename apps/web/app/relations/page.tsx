import type { Metadata } from "next";
import Link from "next/link";
import { BronzeDrum } from "@/components/BronzeDrum";
import { PageHeader } from "@/components/PageHeader";
import { RelationFinder } from "@/components/RelationFinder";
import { RelationList } from "@/components/RelationList";
import { RelationPath } from "@/components/RelationPath";
import { Empty, Section } from "@/components/Section";
import { apiGet } from "@/lib/api";
import { kinshipNote } from "@/lib/relation-notes";
import type { PersonSummary, RelationResult } from "@/lib/types";

export const metadata: Metadata = {
  title: "Tìm mối quan hệ",
  // Result pages depend on the query string; they should not be listed as pages of their own.
  robots: { index: false },
  description:
    "Tìm mối quan hệ họ hàng giữa hai nhân vật lịch sử thế giới, trực tiếp hoặc qua tổ tiên chung.",
};

type Props = {
  searchParams: Promise<{ a?: string; b?: string; disputed?: string; terms?: string }>;
};

export default async function RelationsPage({ searchParams }: Props) {
  const { a, b, disputed, terms } = await searchParams;
  const includeDisputed = disputed === "1";
  const neutralTerms = terms === "neutral";
  // What went wrong with this search, shown in place of the results.
  let problem: string | null = null;
  if (a && b && a === b) problem = "Hãy chọn hai đối tượng khác nhau.";
  else if ((a && !b) || (!a && b)) problem = "Cần chọn đủ cả hai đối tượng.";
  let result: RelationResult | null = null;
  if (a && b && a !== b) {
    try {
      result = await apiGet<RelationResult>(
        `/relations?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}${includeDisputed ? "&includeDisputed=1" : ""}${neutralTerms ? "&terms=neutral" : ""}`,
        { fresh: true },
      );
    } catch {
      problem = "Không tìm được quan hệ lúc này. Kiểm tra lại hai đối tượng hoặc thử lại sau.";
    }
  }
  // Fills a picker from its slug; either a person or a polity can be picked.
  const pre = async (slug?: string) => {
    if (!slug) return undefined;
    if (result) return { slug, name: slug === result.a.slug ? result.a.name : result.b.name };
    for (const kind of ["persons", "polities"]) {
      try {
        const node = await apiGet<{ name: string }>(`/${kind}/${encodeURIComponent(slug)}`);
        return { slug, name: node.name };
      } catch {
        // Not found under this kind; try the next.
      }
    }
    return undefined;
  };
  const missingTerm = result && kinshipNote(result, includeDisputed);
  const [initA, initB] = await Promise.all([pre(a), pre(b)]);
  const flags = {
    ...(includeDisputed ? { disputed: "1" } : {}),
    ...(neutralTerms ? { terms: "neutral" } : {}),
  };
  // Before a first search: pairs of well-connected people to try.
  const people =
    a || b
      ? []
      : await apiGet<{ items: PersonSummary[] }>("/persons?limit=6&sort=notable")
          .then((r) => r.items)
          .catch(() => []);
  const examples = people
    .slice(0, Math.floor(people.length / 2))
    .map((p, i) => [p, people[i + Math.floor(people.length / 2)]!] as const);

  return (
    <>
      <PageHeader
        title="Tìm mối quan hệ"
        description="Chọn hai nhân vật hoặc chính thể để xem họ có quan hệ gì, trực tiếp hay qua những ai."
      />
      <div className="mt-8">
        <RelationFinder
          a={initA}
          b={initB}
          swapHref={
            a && b ? `/relations?${new URLSearchParams({ a: b, b: a, ...flags })}` : undefined
          }
          options={{ disputed: includeDisputed, neutralTerms }}
        />
      </div>

      {examples.length > 0 && (
        <section className="mt-8" aria-labelledby="examples">
          <h2 id="examples" className="text-lg">
            Thử với
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {examples.map(([x, y]) => (
              <li key={x.slug}>
                <Link
                  href={`/relations?a=${x.slug}&b=${y.slug}`}
                  className="bg-card text-foreground hover:border-foreground inline-flex min-h-10 items-center rounded-lg border px-3.5 text-sm font-medium no-underline hover:no-underline"
                >
                  {x.name} và {y.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {problem && (
        <p role="alert" className="text-destructive mt-6 text-sm">
          {problem}
        </p>
      )}

      {result && (
        <>
          {result.kinship && (
            <section
              className="on-lacquer relative mt-8 overflow-hidden rounded-2xl p-6 sm:p-9"
              aria-label="Kết quả"
              data-reveal
            >
              <BronzeDrum className="text-lacquer-accent absolute -right-24 top-1/2 w-96 -translate-y-1/2 opacity-30 max-sm:opacity-15" />
              <div className="relative">
                <p className="max-w-3xl text-balance font-serif text-2xl font-semibold leading-snug sm:text-3xl">
                  {result.kinship.sentence}
                </p>
                <p className="text-muted-foreground mt-3">
                  {result.a.name} là <b className="text-foreground">{result.kinship.aIs}</b>,{" "}
                  {result.b.name} là <b className="text-foreground">{result.kinship.bIs}</b>.
                  {result.kinship.ancestor && (
                    <>
                      {" "}
                      Tổ chung:{" "}
                      <Link href={`/person/${result.kinship.ancestor.slug}`} className="underline">
                        {result.kinship.ancestor.name}
                      </Link>
                      .
                    </>
                  )}
                </p>
                {result.kinship.note && (
                  <p className="text-muted-foreground mt-2 text-sm">{result.kinship.note}</p>
                )}
              </div>
            </section>
          )}

          {missingTerm && <p className="text-muted-foreground mt-8 max-w-3xl">{missingTerm}</p>}

          <div className="mt-10 flex flex-col gap-10">
            {result.direct.length > 0 && (
              <Section title="Quan hệ trực tiếp">
                <RelationList relations={result.direct} />
              </Section>
            )}

            <Section
              title="Họ nối với nhau qua những ai"
              description="Hiện tối đa 5 chuỗi, tìm trong một phạm vi nhất định, nên có thể còn chuỗi khác."
            >
              {result.truncated && (
                <p className="text-muted-foreground mb-3 text-sm">
                  Đồ thị quanh hai đối tượng này rất dày nên kết quả có thể chưa đầy đủ.
                </p>
              )}
              {result.paths.length === 0 ? (
                <Empty>
                  Chưa tìm thấy mối liên hệ nào giữa {result.a.name} và {result.b.name} trong dữ
                  liệu hiện có.
                </Empty>
              ) : (
                <ol className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {result.paths.map((p, i) => (
                    <li key={i}>
                      <RelationPath steps={p.steps} index={i} />
                    </li>
                  ))}
                </ol>
              )}
            </Section>
          </div>
        </>
      )}
    </>
  );
}
