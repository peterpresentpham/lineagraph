import type { ReactNode } from "react";
import { Skeleton, cn } from "@lineagraph/ui";

// Shared building blocks for route-level loading.tsx files, so each one only composes
// these instead of re-writing the same title/grid/list markup.

type HeadingSkeletonProps = {
  titleClassName?: string;
  subtitleClassName?: string;
  className?: string;
};

export function HeadingSkeleton({
  titleClassName = "w-40",
  subtitleClassName = "w-72",
  className,
}: HeadingSkeletonProps) {
  return (
    <div className={className}>
      <Skeleton className={cn("h-8", titleClassName)} />
      <Skeleton className={cn("mt-2 h-5", subtitleClassName)} />
    </div>
  );
}

type SectionSkeletonProps = {
  headingClassName?: string;
  children: ReactNode;
};

// Mirrors the real <Section>: a heading wrapping loading content for that section.
export function SectionSkeleton({ headingClassName = "w-28", children }: SectionSkeletonProps) {
  return (
    <section className="mt-section">
      <Skeleton className={cn("mb-5 h-7", headingClassName)} />
      {children}
    </section>
  );
}

type GridSkeletonProps = {
  count: number;
  itemClassName?: string;
  gridClassName?: string;
  className?: string;
};

export function GridSkeleton({
  count,
  itemClassName = "h-20",
  gridClassName = "sm:grid-cols-2 lg:grid-cols-3",
  className,
}: GridSkeletonProps) {
  return (
    <div className={cn("grid gap-3", gridClassName, className)}>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className={cn("rounded-xl", itemClassName)} />
      ))}
    </div>
  );
}

type RowsSkeletonProps = {
  count: number;
  itemClassName?: string;
  className?: string;
};

export function RowsSkeleton({ count, itemClassName = "h-16", className }: RowsSkeletonProps) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className={cn("rounded-xl", itemClassName)} />
      ))}
    </div>
  );
}

// Mirrors <DetailPage>: title, dates and summary, then sections with the facts at the side.
export function DetailSkeleton() {
  return (
    <>
      <Skeleton className="h-5 w-48" />
      <div className="mt-6 border-b pb-8">
        <Skeleton className="h-14 w-full max-w-md" />
        <Skeleton className="mt-4 h-6 w-56" />
        <Skeleton className="mt-6 h-5 w-full max-w-2xl" />
        <Skeleton className="mt-2 h-5 w-2/3 max-w-xl" />
      </div>
      <div className="mt-8 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="lg:order-last">
          <RowsSkeleton count={5} itemClassName="h-6" />
        </div>
        <div>
          <Skeleton className="h-7 w-32" />
          <Skeleton className="mt-5 h-64" />
        </div>
      </div>
    </>
  );
}
