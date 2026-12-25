import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FilterChips } from "@/components/FilterChips";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { PolityChart } from "@/components/PolityChart";
import { Empty } from "@/components/Section";
import { apiGet, getLabels } from "@/lib/api";
import { listMetadata } from "@/lib/seo";
import type { PolitySummary } from "@/lib/types";

const PAGE_SIZE = 24;

type Props = { searchParams: Promise<{ page?: string; type?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  return listMetadata({
    title: "Chính thể",
    description:
      "Danh sách triều đại và chính quyền trong lịch sử thế giới, theo thứ tự thời gian.",
    path: "/polities",
    page: Math.max(1, Number(params.page) || 1),
    filtered: !!params.type,
  });
}

export default async function PolitiesPage({ searchParams }: Props) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const typeLabels = await getLabels("polity_type");
  // Only a known type is passed on, so a mistyped filter shows everything instead of nothing.
  const type = params.type && params.type in typeLabels ? params.type : "";
  const { items, total } = await apiGet<{ items: PolitySummary[]; total: number }>(
    `/polities?limit=${PAGE_SIZE}&offset=${(page - 1) * PAGE_SIZE}${type ? `&type=${encodeURIComponent(type)}` : ""}`,
  );
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (page > pages) notFound();
  const hrefFor = (p: number, t = type) =>
    `/polities?${new URLSearchParams({ ...(t ? { type: t } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <>
      <PageHeader
        title="Chính thể"
        description={`${total} chính thể, vẽ trên cùng một trục năm.`}
      />
      <FilterChips
        label="Lọc theo loại"
        items={[["", "Tất cả"], ...Object.entries(typeLabels)].map(([code, label]) => ({
          key: code || "all",
          label: label!,
          href: hrefFor(1, code),
          active: code === type,
        }))}
      />
      <div className="mt-8">
        {items.length === 0 ? (
          <Empty>
            Chưa có chính thể nào thuộc loại này. <Link href="/polities">Xem tất cả</Link>
          </Empty>
        ) : (
          <PolityChart polities={items} typeLabels={typeLabels} />
        )}
      </div>
      <Pagination page={page} pages={pages} hrefFor={hrefFor} />
    </>
  );
}
