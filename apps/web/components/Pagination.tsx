import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@lineagraph/ui";

type Props = {
  page: number;
  pages: number;
  /** Builds the URL of another page, keeping the other filters in the query string. */
  hrefFor: (page: number) => string;
};

const itemClass =
  "text-foreground hover:bg-muted inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-lg px-2 text-[0.9375rem] font-medium tabular-nums no-underline hover:no-underline";

export function Pagination({ page, pages, hrefFor }: Props) {
  if (pages <= 1) return null;
  // First, last and the neighbours of the current page; a skipped stretch shows as "…".
  const shown = Array.from({ length: pages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === pages || Math.abs(p - page) <= 1,
  );
  return (
    <nav aria-label="Phân trang" className="mt-8 flex items-center justify-center gap-1">
      {page > 1 && (
        <Link href={hrefFor(page - 1)} rel="prev" className={itemClass} aria-label="Trang trước">
          <ChevronLeft className="size-4" aria-hidden />
          <span className="max-sm:hidden">Trước</span>
        </Link>
      )}
      {shown.map((p, i) => (
        <span key={p} className="flex items-center">
          {i > 0 && p - shown[i - 1]! > 1 && (
            <span className="text-muted-foreground px-1" aria-hidden>
              …
            </span>
          )}
          {p === page ? (
            <span
              aria-current="page"
              aria-label={`Trang ${p}`}
              className={cn(itemClass, "bg-foreground text-background hover:bg-foreground")}
            >
              {p}
            </span>
          ) : (
            <Link href={hrefFor(p)} className={itemClass} aria-label={`Trang ${p}`}>
              {p}
            </Link>
          )}
        </span>
      ))}
      {page < pages && (
        <Link href={hrefFor(page + 1)} rel="next" className={itemClass} aria-label="Trang sau">
          <span className="max-sm:hidden">Sau</span>
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      )}
    </nav>
  );
}
