import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { GraphExplorer } from "@/components/GraphExplorer";
import { StarterLinks } from "@/components/StarterLinks";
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
        title="Sơ đồ quan hệ"
        description="Chọn một nhân vật hoặc chính thể để xem những ai liên quan quanh họ."
        className="mb-8"
      />
      {/* Keyed by status too, so nothing is carried over from one bad link to the next. */}
      <GraphExplorer
        key={`${node ?? ""}:${found?.status ?? "none"}`}
        initial={found?.status === "ok" ? found.root : undefined}
        initialStatus={found && found.status !== "ok" ? found.status : undefined}
      />
      {!node && <StarterLinks hrefFor={(slug) => `/graph?node=${encodeURIComponent(slug)}`} />}
    </>
  );
}
