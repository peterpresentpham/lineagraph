import type { Metadata } from "next";
import { FamilyTreeExplorer } from "@/components/FamilyTreeExplorer";
import { PageHeader } from "@/components/PageHeader";
import { StarterLinks } from "@/components/StarterLinks";

// The starting people come from the API, which is not running while the site is built.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cây gia phả",
  // Only a way into the trees of single people, which are not listed either.
  robots: { index: false },
  description: "Chọn một nhân vật lịch sử để xem cây gia phả, mỗi hàng là một đời.",
};

export default function TreeIndexPage() {
  return (
    <>
      <PageHeader
        title="Cây gia phả"
        description="Mỗi hàng là một đời: cha mẹ, ông bà ở trên, con cháu ở dưới."
        className="mb-8"
      />
      <FamilyTreeExplorer />
      <StarterLinks hrefFor={(slug) => `/tree/${encodeURIComponent(slug)}`} />
    </>
  );
}
