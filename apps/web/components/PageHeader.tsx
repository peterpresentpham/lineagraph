import type { ReactNode } from "react";

type Props = { title: string; description?: ReactNode; className?: string };

export function PageHeader({ title, description, className }: Props) {
  return (
    <header className={className} data-reveal>
      <h1>{title}</h1>
      {description && (
        <div className="text-muted-foreground mt-2 max-w-2xl text-pretty text-lg">
          {description}
        </div>
      )}
    </header>
  );
}
