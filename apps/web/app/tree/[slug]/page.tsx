import type { Metadata } from "next";
import { FamilyTreeExplorer } from "@/components/FamilyTreeExplorer";
import { PageHeader } from "@/components/PageHeader";
import { apiResult } from "@/lib/api";

export const metadata: Metadata = {
  title: "Cây gia phả",
  // The same family shows up in the tree of each of its members; only their own pages are listed.
  robots: { index: false },
  description: "Cây gia phả của một nhân vật lịch sử, mỗi hàng là một đời.",
};

type Props = { params: Promise<{ slug: string }> };

export default async function TreePage({ params }: Props) {
  const slug = decodeURIComponent((await params).slug);
  const found = await apiResult<{ name: string }>(`/persons/${encodeURIComponent(slug)}`);
  const name = found.status === "ok" ? found.data.name : null;
  return (
    <>
      <PageHeader
        eyebrow="Khám phá"
        title={name ? `Cây gia phả của ${name}` : "Cây gia phả"}
        description="Mỗi hàng là một đời: cha mẹ, ông bà ở trên, con cháu ở dưới."
        className="mb-8"
      />
      {/* Keyed by status too, so nothing is carried over from one link to the next. */}
      <FamilyTreeExplorer
        key={`${slug}:${found.status}`}
        initial={name ? { slug, name } : undefined}
        initialStatus={found.status === "ok" ? undefined : found.status}
      />
    </>
  );
}
