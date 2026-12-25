import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { FilterChips } from "@/components/FilterChips";
import { PageHeader } from "@/components/PageHeader";
import { Empty } from "@/components/Section";
import { TimelineList } from "@/components/TimelineList";
import { apiGet } from "@/lib/api";
import { centuryEnd, centuryLabel } from "@/lib/labels";
import type { TimelineEntry } from "@/lib/types";

export const metadata: Metadata = {
  title: "Dòng thời gian",
  description:
    "Chính thể, nhân vật và sự kiện lịch sử thế giới theo thứ tự thời gian, chọn từng thế kỷ để xem.",
  alternates: { canonical: "/timeline" },
};

// Reads the API, which is not running while the site is built, so render per request (the fetches
// inside are still cached for a minute, see lib/api.ts).
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ c?: string }> };

export default async function TimelinePage({ searchParams }: Props) {
  const { c } = await searchParams;
  const index = await apiGet<{ century: number; count: number }[]>("/timeline/centuries");

  // The century asked for if it exists, else the earliest one that has entries.
  const asked = Number(c);
  const century = index.some((i) => i.century === asked) ? asked : index[0]?.century;
  const entries =
    century === undefined
      ? []
      : await apiGet<TimelineEntry[]>(`/timeline?century=${century}&limit=1000`);
  const position = index.findIndex((i) => i.century === century);
  const previous = position > 0 ? index[position - 1] : undefined;
  const next = position >= 0 ? index[position + 1] : undefined;

  return (
    <>
      <PageHeader
        title="Dòng thời gian"
        description="Ai sống cùng thời với ai: mỗi thanh là một cuộc đời hoặc một triều đại bắt đầu trong thế kỷ đã chọn."
      />
      {index.length === 0 ? (
        <div className="mt-8">
          <Empty>Dữ liệu đang được biên soạn, chưa có mốc thời gian nào.</Empty>
        </div>
      ) : (
        <>
          <FilterChips
            label="Chọn thế kỷ"
            items={index.map((i) => ({
              key: String(i.century),
              label: centuryLabel(i.century).replace("Thế kỷ ", "TK "),
              href: `/timeline?c=${i.century}`,
              count: i.count,
              active: i.century === century,
            }))}
          />

          <section className="mt-8" aria-labelledby="century-title">
            <h2 id="century-title" className="mb-5 text-2xl">
              {century !== undefined && centuryLabel(century)}
            </h2>
            <TimelineList
              entries={entries}
              clipTo={century === undefined ? undefined : centuryEnd(century) + 100}
            />
          </section>

          <nav
            aria-label="Thế kỷ trước và sau"
            className="mt-6 flex items-center justify-between gap-3 font-medium"
          >
            {previous ? (
              <Link
                href={`/timeline?c=${previous.century}`}
                className="inline-flex min-h-11 items-center gap-1.5"
              >
                <ArrowLeft className="size-4" aria-hidden /> {centuryLabel(previous.century)}
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link
                href={`/timeline?c=${next.century}`}
                className="inline-flex min-h-11 items-center gap-1.5"
              >
                {centuryLabel(next.century)} <ArrowRight className="size-4" aria-hidden />
              </Link>
            )}
          </nav>
        </>
      )}
    </>
  );
}
