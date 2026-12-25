import { GridSkeleton, HeadingSkeleton, SectionSkeleton } from "@/components/Skeletons";

export default function Loading() {
  return (
    <>
      <HeadingSkeleton titleClassName="h-12 w-full max-w-lg" subtitleClassName="w-full max-w-xl" />
      <SectionSkeleton headingClassName="w-28">
        <GridSkeleton count={6} itemClassName="h-20" />
      </SectionSkeleton>
      <SectionSkeleton headingClassName="w-24">
        <GridSkeleton
          count={8}
          itemClassName="h-24"
          gridClassName="sm:grid-cols-2 lg:grid-cols-4"
        />
      </SectionSkeleton>
    </>
  );
}
