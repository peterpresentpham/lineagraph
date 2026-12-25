"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { cn } from "@lineagraph/ui";

type Props = {
  label: string;
  items: { key: string; label: string; href: string; count?: number; active: boolean }[];
};

/** A row of links that narrow a list; scrolls sideways on a phone instead of stacking up. */
export function FilterChips({ label, items }: Props) {
  const strip = useRef<HTMLElement>(null);
  const activeKey = items.find((item) => item.active)?.key;

  // On a phone the chosen chip may start outside the strip; bring it to the middle.
  useEffect(() => {
    const nav = strip.current;
    const chip = nav?.querySelector<HTMLElement>("[aria-current]");
    if (!nav || !chip) return;
    const offset = chip.getBoundingClientRect().left - nav.getBoundingClientRect().left;
    nav.scrollLeft += offset - (nav.clientWidth - chip.clientWidth) / 2;
  }, [activeKey]);

  return (
    <nav
      ref={strip}
      aria-label={label}
      className="max-sm:-mx-gutter max-sm:px-gutter mt-6 flex gap-2 overflow-x-auto pb-1 sm:flex-wrap"
    >
      {items.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          aria-current={item.active ? "true" : undefined}
          className={cn(
            "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3.5 text-sm font-medium no-underline transition-colors hover:no-underline",
            item.active
              ? "bg-foreground text-background border-foreground"
              : "bg-card text-foreground hover:border-foreground",
          )}
        >
          {item.label}
          {item.count !== undefined && (
            <span className="tabular-nums opacity-70">{item.count}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}
