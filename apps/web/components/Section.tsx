import type { ReactNode } from "react";

type SectionProps = {
  title: string;
  /** Anchor for the table of contents. */
  id?: string;
  /** One line under the title. */
  description?: string;
  /** Larger heading, for the main sections of the home page. */
  large?: boolean;
  action?: ReactNode;
  children: ReactNode;
};

export function Section({ title, id, description, large, action, children }: SectionProps) {
  return (
    <section id={id} className="scroll-mt-22">
      <div data-reveal className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <h2 className={large ? "text-[length:var(--text-headline)] leading-tight" : "text-2xl"}>
            {title}
          </h2>
          {description && <p className="text-muted-foreground mt-1.5 max-w-2xl">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

type EmptyProps = { children: ReactNode };

export function Empty({ children }: EmptyProps) {
  return (
    <div className="text-muted-foreground rounded-lg border border-dashed px-6 py-10 text-center">
      {children}
    </div>
  );
}
