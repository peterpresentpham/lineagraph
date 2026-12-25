"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, Search, X } from "lucide-react";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
  ThemeToggle,
  cn,
} from "@lineagraph/ui";
import { Logo } from "@/components/Logo";
import { SearchBox } from "@/components/SearchBox";
import { order } from "@/lib/motion";
import { isActive, nav } from "@/lib/nav";

const linkClass = (active: boolean) =>
  cn(
    "text-muted-foreground hover:text-foreground h-header after:bg-primary relative inline-flex items-center gap-1 whitespace-nowrap px-2.5 text-[0.9375rem] font-medium no-underline transition-colors after:absolute after:inset-x-2.5 after:bottom-0 after:h-0.5 after:origin-left after:scale-x-0 after:transition-transform after:duration-300 hover:no-underline hover:after:scale-x-100 xl:px-3",
    active && "text-foreground after:scale-x-100",
  );

// One bar at every width. Wide: the main sections, a menu for the other tools, search. Narrow: the
// sections move into a side sheet and search opens under the bar, so the page keeps the screen.
export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const more = nav.filter((item) => !item.main);

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  return (
    <header className="bg-background sticky top-0 z-30 border-b print:hidden">
      <div className="container-page h-header flex items-center gap-2 lg:gap-3 xl:gap-5">
        <Logo />
        <nav aria-label="Điều hướng chính" className="hidden items-center lg:flex">
          {nav
            .filter((item) => item.main)
            .map((item) => {
              const active = isActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={linkClass(active)}
                >
                  {item.label}
                </Link>
              );
            })}
          <DropdownMenu>
            <DropdownMenuTrigger
              className={linkClass(more.some((item) => isActive(pathname, item)))}
            >
              Khám phá <ChevronDown className="size-4" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className="data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-top-2 w-72 origin-top-left"
            >
              {more.map(({ href, label, hint, icon: Icon }) => (
                <DropdownMenuItem key={href} asChild>
                  <Link
                    href={href}
                    className="text-foreground items-start no-underline hover:no-underline"
                  >
                    <Icon className="text-primary mt-1" aria-hidden />
                    <span>
                      <span className="block font-medium">{label}</span>
                      <span className="text-muted-foreground block">{hint}</span>
                    </span>
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>
        <div className="ml-auto hidden w-full min-w-0 max-w-60 lg:block">
          <SearchBox shortcut />
        </div>
        <div className="flex items-center max-lg:ml-auto">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 lg:hidden"
            aria-label={searchOpen ? "Đóng tìm kiếm" : "Tìm kiếm"}
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen((open) => !open)}
          >
            {searchOpen ? <X className="size-5" /> : <Search className="size-5" />}
          </Button>
          <ThemeToggle className="size-11" />
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-11 lg:hidden"
                aria-label="Mở menu"
              >
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent showCloseButton={false} className="w-[min(22rem,88vw)] gap-0">
              <div className="h-header flex shrink-0 items-center justify-between border-b pl-5 pr-2">
                <SheetTitle className="font-serif text-lg">Khám phá</SheetTitle>
                <SheetClose asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-11"
                    aria-label="Đóng menu"
                  >
                    <X className="size-5" />
                  </Button>
                </SheetClose>
              </div>
              <SheetDescription className="sr-only">Các mục của trang</SheetDescription>
              <nav aria-label="Điều hướng chính" className="overflow-y-auto p-2">
                {nav.map((item, i) => {
                  const active = isActive(pathname, item);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      data-reveal
                      style={order(i)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "text-foreground flex items-start gap-3.5 rounded-lg px-3 py-2.5 no-underline hover:no-underline",
                        active && "bg-accent",
                      )}
                    >
                      <Icon className="text-primary mt-0.5 size-5 shrink-0" aria-hidden />
                      <span>
                        <span className="block font-medium leading-snug">{item.label}</span>
                        <span className="text-muted-foreground block text-sm">{item.hint}</span>
                      </span>
                    </Link>
                  );
                })}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      {searchOpen && (
        <div className="px-gutter pb-3 lg:hidden">
          <SearchBox autoFocus />
        </div>
      )}
    </header>
  );
}
