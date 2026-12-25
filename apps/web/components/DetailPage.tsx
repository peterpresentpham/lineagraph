import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { CiteButton } from "@/components/CiteButton";
import { ReportLink } from "@/components/ReportLink";
import { order } from "@/lib/motion";
import { SITE_URL } from "@/lib/site";

type Props = {
  /** The list this record belongs to. */
  parent: { href: string; label: string };
  title: string;
  /** The dates, under the title. */
  dates: string;
  lead?: string | null;
  /** Short facts; entries without a value are left out. */
  facts: { label: string; value: ReactNode }[];
  actions: { href: string; label: string; icon: LucideIcon }[];
  /** Sections on the page, for the table of contents. */
  contents: { id: string; label: string }[];
  /** Path of the page, for citing and reporting it. */
  path: string;
  children: ReactNode;
};

/** Frame of a person, polity or event page: title and summary, facts at the side, then sections. */
export function DetailPage(props: Props) {
  const { parent, title, dates, lead, facts, actions, contents, path, children } = props;
  const shownFacts = facts.filter((f) => f.value);
  return (
    <>
      <nav aria-label="Đường dẫn" className="text-muted-foreground text-sm print:hidden">
        <Link href={parent.href} className="text-muted-foreground inline-block py-2 underline">
          {parent.label}
        </Link>
        <span aria-hidden> / </span>
        <span aria-current="page">{title}</span>
      </nav>
      <header className="mt-3 border-b pb-8">
        <h1 className="text-display" data-reveal>
          {title}
        </h1>
        <p className="text-muted-foreground mt-3 font-serif text-xl" data-reveal style={order(1)}>
          {dates}
        </p>
        {lead && (
          <p
            className="max-w-prose-page mt-5 whitespace-pre-line text-pretty text-lg leading-relaxed"
            data-reveal
            style={order(2)}
          >
            {lead}
          </p>
        )}
      </header>

      <div className="mt-8 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <aside className="lg:order-last">
          <div className="top-22 flex flex-col gap-7 lg:sticky">
            {shownFacts.length > 0 && (
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-2.5 text-[0.9375rem]">
                {shownFacts.map((f) => (
                  <div key={f.label} className="contents">
                    <dt className="text-muted-foreground">{f.label}</dt>
                    <dd className="font-medium">{f.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            <ul className="flex flex-wrap gap-2 lg:flex-col print:hidden">
              {actions.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="bg-card text-foreground hover:border-foreground flex h-11 items-center gap-2.5 rounded-lg border px-3.5 text-sm font-medium no-underline transition-colors hover:no-underline"
                  >
                    <Icon className="text-primary size-4" aria-hidden /> {label}
                  </Link>
                </li>
              ))}
            </ul>
            {contents.length > 2 && (
              <nav aria-label="Mục lục" className="hidden lg:block print:hidden">
                <h2 className="text-muted-foreground font-sans text-sm font-normal">
                  Trên trang này
                </h2>
                <ul className="mt-1.5 border-l">
                  {contents.map((c) => (
                    <li key={c.id}>
                      <a
                        href={`#${c.id}`}
                        className="text-foreground hover:text-primary block py-1 pl-4 text-sm no-underline"
                      >
                        {c.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </div>
        </aside>
        <div className="flex min-w-0 flex-col gap-12">{children}</div>
      </div>

      <div className="mt-12 flex flex-wrap items-center gap-x-6 border-t pt-3 print:hidden">
        <CiteButton title={title} url={`${SITE_URL}${path}`} />
        <ReportLink path={path} />
      </div>
    </>
  );
}
