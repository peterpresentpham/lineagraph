import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EventTimeline } from "@/components/EventTimeline";
import { FilterChips } from "@/components/FilterChips";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { Empty } from "@/components/Section";
import { apiGet, getLabels } from "@/lib/api";
import { listMetadata } from "@/lib/seo";
import type { EventSummary } from "@/lib/types";

const PAGE_SIZE = 24;

type Props = { searchParams: Promise<{ page?: string; type?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  return listMetadata({
    title: "Sự kiện",
    description:
      "Trận đánh, hiệp ước, lễ đăng quang và các sự kiện lịch sử, theo thứ tự thời gian.",
    path: "/events",
    page: Math.max(1, Number(params.page) || 1),
    filtered: !!params.type,
  });
}

export default async function EventsPage({ searchParams }: Props) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const typeLabels = await getLabels("event_type");
  const type = params.type && params.type in typeLabels ? params.type : "";
  // Only the types that have events are offered as filters. The first 200 events are enough to know
  // that for now; past that, every type is offered.
  const all = await apiGet<{ items: EventSummary[]; total: number }>("/events?limit=200");
  const complete = all.total <= all.items.length;
  const countOf = (code: string) => all.items.filter((e) => e.eventType === code).length;
  const filters = Object.entries(typeLabels).filter(([code]) => !complete || countOf(code) > 0);
  const { items, total } = await apiGet<{ items: EventSummary[]; total: number }>(
    `/events?limit=${PAGE_SIZE}&offset=${(page - 1) * PAGE_SIZE}${type ? `&type=${encodeURIComponent(type)}` : ""}`,
  );
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (page > pages) notFound();
  const hrefFor = (p: number, t = type) =>
    `/events?${new URLSearchParams({ ...(t ? { type: t } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <>
      <PageHeader
        title="Sự kiện"
        description={
          total > 0
            ? `${total} sự kiện, theo thứ tự thời gian.`
            : "Trận đánh, hiệp ước, lễ đăng quang và những biến cố khác."
        }
      />
      {(total > 0 || type) && (
        <FilterChips
          label="Lọc theo loại"
          items={[["", "Tất cả"], ...filters].map(([code, label]) => ({
            key: code || "all",
            label: label!,
            href: hrefFor(1, code),
            count: complete ? (code ? countOf(code!) : all.total) : undefined,
            active: code === type,
          }))}
        />
      )}
      <div className="mt-8">
        {items.length === 0 ? (
          <Empty>
            {type ? (
              <>
                Chưa có sự kiện nào thuộc loại này. <Link href="/events">Xem tất cả</Link>
              </>
            ) : (
              <>
                Phần sự kiện đang được biên soạn. Trong lúc chờ, bạn có thể xem{" "}
                <Link href="/timeline">dòng thời gian</Link> các nhân vật và triều đại.
              </>
            )}
          </Empty>
        ) : (
          <EventTimeline events={items} />
        )}
      </div>
      <Pagination page={page} pages={pages} hrefFor={hrefFor} />
    </>
  );
}
