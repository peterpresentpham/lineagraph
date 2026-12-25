"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button, cn } from "@lineagraph/ui";
import { PUBLIC_API_URL } from "@/lib/site";
import type { SearchResult } from "@/lib/types";
import { searchKindLabels } from "@/lib/labels";

const MAX_OPTIONS = 6;

type Props = {
  /** "lg" is the main field of the home and search pages. */
  size?: "md" | "lg";
  defaultValue?: string;
  placeholder?: string;
  autoFocus?: boolean;
  /** Press "/" anywhere on the page to jump here. */
  shortcut?: boolean;
};

// The search field of the site: an ARIA combobox that suggests matches as you type. Enter
// with no option highlighted still submits the plain form, which lists every result.
export function SearchBox({
  size = "md",
  defaultValue = "",
  placeholder = "Tìm nhân vật, triều đại, năm...",
  autoFocus,
  shortcut,
}: Props) {
  const large = size === "lg";
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const router = useRouter();
  const [q, setQ] = useState(defaultValue);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    request.current?.abort();
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${PUBLIC_API_URL}/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        setResults((await res.json()) as SearchResult[]);
        setActive(-1);
      } catch {
        // Suggestions are a convenience; pressing Enter still searches.
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);

  useEffect(() => {
    if (autoFocus) input.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    if (!shortcut) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable]")) return;
      // Hidden on narrow screens, where focusing it would do nothing.
      if (!input.current?.offsetParent) return;
      e.preventDefault();
      input.current.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [shortcut]);

  const shown = results.slice(0, MAX_OPTIONS);
  const expanded = open && shown.length > 0;
  const go = (r: SearchResult) => {
    setOpen(false);
    setQ("");
    router.push(`/${r.kind}/${r.slug}`);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (shown.length ? (i + 1) % shown.length : -1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (shown.length ? (i <= 0 ? shown.length - 1 : i - 1) : -1));
    } else if (e.key === "Enter" && expanded && active >= 0 && shown[active]) {
      e.preventDefault();
      go(shown[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <form action="/search" className="relative w-full">
      <label className="relative block">
        <span className="sr-only">Tìm nhân vật, chính thể hoặc sự kiện</span>
        <Search
          className={cn(
            "pointer-events-none absolute top-1/2 -translate-y-1/2",
            large
              ? "text-popover-foreground/65 left-4 size-5"
              : "text-muted-foreground left-3 size-4",
          )}
          aria-hidden
        />
        <input
          ref={input}
          name="q"
          type="search"
          role="combobox"
          aria-expanded={expanded}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${id}-opt-${active}` : undefined}
          autoComplete="off"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          placeholder={shortcut ? "Tìm kiếm (phím /)" : placeholder}
          className={cn(
            "border-input focus:border-ring focus:ring-ring/25 w-full rounded-lg border outline-none transition focus:ring-4",
            // The large one also sits on the lacquer hero, so it takes the page's own (popover) colours.
            large
              ? "bg-popover text-popover-foreground placeholder:text-popover-foreground/65 h-14 pl-12 pr-24 text-base"
              : "bg-card text-foreground placeholder:text-muted-foreground h-10 pl-9 pr-3 text-base lg:text-sm",
          )}
        />
      </label>
      {large && (
        <Button type="submit" className="absolute right-2 top-2 h-10 px-5">
          Tìm
        </Button>
      )}
      {expanded && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label="Gợi ý"
          onMouseDown={(e) => e.preventDefault()}
          className="bg-popover text-popover-foreground absolute right-0 z-40 mt-1.5 w-full min-w-72 overflow-hidden rounded-xl border shadow-lg"
        >
          {shown.map((r, i) => (
            <li
              key={r.id}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              onClick={() => go(r)}
              className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-sm ${i === active ? "bg-accent text-accent-foreground" : "hover:bg-accent hover:text-accent-foreground"}`}
            >
              {r.name}
              <span className="shrink-0 text-xs opacity-75">{searchKindLabels[r.kind]}</span>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
