import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { GraphExplorer } from "@/components/GraphExplorer";
import { apiResult } from "@/lib/api";
import { findGraphRoot } from "@/lib/graph-root";

export const metadata: Metadata = {
  title: "Sơ đồ quan hệ",
  // Result pages depend on the query string; they should not be listed as pages of their own.
  robots: { index: false },
  description: "Sơ đồ trực quan quan hệ giữa nhân vật và chính thể trong lịch sử thế giới.",
};

type Props = { searchParams: Promise<{ node?: string }> };

export default async function GraphPage({ searchParams }: Props) {
  const { node } = await searchParams;
  const found = node ? await findGraphRoot(node, apiResult) : undefined;
  return (
    <>
      <PageHeader
        eyebrow="Khám phá"
        title="Sơ đồ quan hệ"
        description="Chọn một nhân vật hoặc chính thể để xem những ai liên quan quanh họ. Mỗi lần hiện một số lượng vừa phải, bấm “+N” hoặc “Tải thêm” để mở rộng."
        className="mb-8"
      />
      {/* Keyed by status too, so nothing is carried over from one bad link to the next. */}
      <GraphExplorer
        key={`${node ?? ""}:${found?.status ?? "none"}`}
        initial={found?.status === "ok" ? found.root : undefined}
        initialStatus={found && found.status !== "ok" ? found.status : undefined}
      />
    </>
  );
}
