import Link from "next/link";
import { cn } from "@lineagraph/ui";
import type { PathStep } from "@/lib/types";

type Props = { steps: PathStep[]; index: number };

/** One chain between two people or polities, read from top to bottom, one step per line. */
export function RelationPath({ steps, index }: Props) {
  return (
    <div className="bg-card rounded-md border p-4">
      <h3 className="text-muted-foreground mb-3 font-sans text-xs font-normal">
        Chuỗi {index + 1} · {steps.length} bước
      </h3>
      <ol className="flex flex-col gap-2">
        {steps.map((step, i) => {
          const isOffice = step.source === "tenure";
          return (
            <li
              key={i}
              className={cn(
                "min-w-0 break-words border-l-2 py-1 pl-3 text-sm",
                isOffice && "border-[var(--highlight)]",
              )}
            >
              {isOffice && <span className="text-muted-foreground block text-xs">Chức vụ</span>}
              <Link href={`/${step.from.kind}/${step.from.slug}`} className="font-semibold">
                {step.from.name}
              </Link>
              <span className="text-muted-foreground">
                {" · "}
                {step.typeLabel}
                {/* Says "còn tranh cãi" too, when the step is. */}
                {step.details.length > 0 && ` (${step.details.join(", ")})`}
                {" · "}
              </span>
              <Link href={`/${step.to.kind}/${step.to.slug}`} className="font-semibold">
                {step.to.name}
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
