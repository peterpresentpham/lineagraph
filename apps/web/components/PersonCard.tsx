import Link from "next/link";
import { Badge } from "@lineagraph/ui";
import { Monogram } from "@/components/Monogram";
import { historicityLabels, lifeSpan } from "@/lib/labels";
import type { PersonSummary } from "@/lib/types";

type Props = { person: PersonSummary };

export function PersonCard({ person }: Props) {
  return (
    <Link
      href={`/person/${person.slug}`}
      className="surface-interactive group flex items-center gap-3.5 p-4"
    >
      <Monogram name={person.name} seed={person.slug} />
      <div className="min-w-0">
        <div className="text-foreground font-semibold leading-snug">{person.name}</div>
        <div className="text-muted-foreground text-sm">
          {lifeSpan(person.birth, person.death) || "Chưa rõ năm sinh, năm mất"}
        </div>
        {person.historicity !== "historical" && (
          <Badge variant="warning" className="mt-1.5">
            {historicityLabels[person.historicity]}
          </Badge>
        )}
      </div>
    </Link>
  );
}
