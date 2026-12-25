import Link from "next/link";
import type { FamilyTreeData } from "@lineagraph/ui/graph";
import { familyList } from "@/lib/family-tree";

type Props = { id: string; tree: FamilyTreeData };

/** The whole tree as text: how to read it on a phone or with a screen reader. */
export function FamilyTreeList({ id, tree }: Props) {
  return (
    <section
      id={id}
      tabIndex={-1}
      aria-labelledby={`${id}-title`}
      className="mt-section scroll-mt-24 outline-none"
    >
      <h2 id={`${id}-title`}>Danh sách theo đời</h2>
      {familyList(tree).map(({ generation, label, people }) => (
        <div key={generation} className="mt-6">
          <h3 className="mb-3 text-base">{label}</h3>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {people.map(({ person, parents, spouses }) => (
              <li key={person.id} className="surface min-w-0 break-words p-3 text-sm">
                <Link
                  href={`/person/${person.slug}`}
                  className="text-foreground py-1 text-base font-semibold"
                >
                  {person.name}
                </Link>
                {person.id === tree.rootId && (
                  <span className="text-muted-foreground"> · trung tâm</span>
                )}
                {parents.length > 0 && (
                  <p className="text-muted-foreground mt-1">Cha/mẹ: {parents.join(", ")}</p>
                )}
                {spouses.length > 0 && (
                  <p className="text-muted-foreground mt-1">Vợ/chồng: {spouses.join(", ")}</p>
                )}
                {person.hasMoreRelatives && (
                  <p className="text-muted-foreground mt-1">Còn người thân chưa hiện</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
