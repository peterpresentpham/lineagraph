import Link from "next/link";
import { Waypoints } from "lucide-react";
import { cn } from "@lineagraph/ui";

type Props = { showName?: boolean; className?: string };

// Brand mark: solid tile with a node-graph glyph, plus the product name.
export function Logo({ showName = true, className }: Props) {
  return (
    <Link
      href="/"
      aria-label="Sử Phả - trang chủ"
      className={cn(
        "flex shrink-0 items-center gap-2.5 whitespace-nowrap no-underline hover:no-underline",
        className,
      )}
    >
      <span className="bg-primary text-primary-foreground grid size-9 shrink-0 place-items-center rounded-lg">
        <Waypoints className="size-5" />
      </span>
      {showName && (
        <span className="text-foreground font-serif text-xl font-semibold tracking-tight">
          Sử Phả
        </span>
      )}
    </Link>
  );
}
