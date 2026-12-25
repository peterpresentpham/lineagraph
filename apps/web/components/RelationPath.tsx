import Link from "next/link";
import { order } from "@/lib/motion";
import type { NodeRef, PathStep } from "@/lib/types";

type Props = { steps: PathStep[]; index: number };

/** One chain between two people or polities, drawn as stops joined by what links them. */
export function RelationPath({ steps, index }: Props) {
  return (
    <div className="surface h-full p-5">
      <h3 className="text-muted-foreground mb-4 font-sans text-sm font-normal">
        Chuỗi {index + 1}, {steps.length} bước
      </h3>
      <ol>
        {steps[0] && (
          <li>
            <Stop node={steps[0].from} />
          </li>
        )}
        {steps.map((step, i) => (
          <li key={i} data-reveal style={order(index + (i + 1) * 2)}>
            {/* Says "còn tranh cãi" too, when the step is. */}
            <div
              className={`text-muted-foreground ml-[5px] border-l-2 py-2.5 pl-5 text-sm ${step.disputed ? "border-dashed" : ""}`}
            >
              {step.typeLabel}
              {step.details.length > 0 && ` (${step.details.join(", ")})`}
            </div>
            <Stop node={step.to} />
          </li>
        ))}
      </ol>
    </div>
  );
}

type StopProps = { node: NodeRef };

function Stop({ node }: StopProps) {
  return (
    <Link
      href={`/${node.kind}/${node.slug}`}
      className="text-foreground flex items-center gap-3.5 font-semibold"
    >
      <span
        className={`bg-primary size-3 shrink-0 ${node.kind === "person" ? "rounded-full" : "rounded-[2px]"}`}
        aria-hidden
      />
      {node.name}
    </Link>
  );
}
