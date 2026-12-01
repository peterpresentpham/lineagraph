import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@lineagraph/ui";
import { PageHeader } from "@/components/PageHeader";
import { NodePicker } from "@/components/NodePicker";
import { RelationList } from "@/components/RelationList";
import { RelationPath } from "@/components/RelationPath";
import { Empty, Section } from "@/components/Section";
import { apiGet } from "@/lib/api";
import { kinshipNote } from "@/lib/relation-notes";
import type { RelationResult } from "@/lib/types";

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

  return (
    <>
      <PageHeader
        eyebrow="Khám phá"
        title="Tìm mối quan hệ"
        description="Chọn hai nhân vật hoặc chính thể để xem họ có quan hệ gì, trực tiếp hay qua những ai."
      />
      <form id="finder" className="surface mt-8 flex flex-col gap-4 p-5 sm:flex-row sm:items-end">
        <NodePicker key={`a-${initA?.slug}`} name="a" label="Người thứ nhất" initial={initA} />
        <NodePicker key={`b-${initB?.slug}`} name="b" label="Người thứ hai" initial={initB} />
        <Button type="submit" size="lg">
          Tìm
        </Button>
      </form>
      <label className="text-muted-foreground mt-3 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          form="finder"
          name="disputed"
          value="1"
          defaultChecked={includeDisputed}
        />
        Bao gồm cả quan hệ còn tranh cãi
      </label>
      <label className="text-muted-foreground mt-2 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          form="finder"
          name="terms"
          value="neutral"
          defaultChecked={neutralTerms}
        />
        Dùng cách gọi trung tính (không phân nội/ngoại, bác/chú/cô/cậu/dì), hợp với gia đình ngoài
        Việt Nam
      </label>

      {problem && (
        <p role="alert" className="text-destructive mt-6 text-sm">
          {problem}
        </p>
      )}

      {result && (
        <>
          {result.kinship && (
            <div className="border-primary bg-accent mt-8 rounded-md border p-5">
              <div className="text-muted-foreground text-xs uppercase tracking-wide">
                Quan hệ họ hàng
              </div>
              <p className="mt-1 font-serif text-2xl">{result.kinship.sentence}</p>
              <p className="text-muted-foreground mt-1">
                {result.a.name} là <b>{result.kinship.aIs}</b>, {result.b.name} là{" "}
                <b>{result.kinship.bIs}</b>
                {result.kinship.ancestor && (
                  <>
                    {" "}
                    · Tổ chung:{" "}
                    <Link href={`/person/${result.kinship.ancestor.slug}`}>
                      {result.kinship.ancestor.name}
                    </Link>
                  </>
                )}
              </p>
              {result.kinship.note && (
                <p className="text-muted-foreground mt-1 text-sm">{result.kinship.note}</p>
              )}
            </div>
          )}

          {missingTerm && (
            <p className="text-muted-foreground mt-8 rounded-md border p-5 text-sm">
              {missingTerm}
            </p>
          )}

          {result.direct.length > 0 && (
            <Section title="Quan hệ trực tiếp">
              <RelationList relations={result.direct} />
            </Section>
          )}

          <Section title="Các chuỗi quan hệ">
            <p className="text-muted-foreground mb-3 text-sm">
              Trang chỉ hiện tối đa 5 chuỗi và chỉ tìm trong một phạm vi nhất định, nên có thể còn
              chuỗi khác.
            </p>
            {result.truncated && (
              <p className="text-muted-foreground mb-3 text-sm">
                Đồ thị quanh hai đối tượng này rất dày nên kết quả có thể chưa đầy đủ.
              </p>
            )}
            {result.paths.length === 0 ? (
              <Empty>
                Chưa tìm thấy mối liên hệ nào giữa {result.a.name} và {result.b.name} trong dữ liệu
                hiện có.
              </Empty>
            ) : (
              <ol className="flex flex-col gap-4">
                {result.paths.map((p, i) => (
                  <li key={i}>
                    <RelationPath steps={p.steps} index={i} />
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </>
      )}
    </>
  );
}
