import Link from "next/link";
import { apiGet } from "@/lib/api";
import type { PersonSummary } from "@/lib/types";

type Props = { hrefFor: (slug: string) => string };

/** A few well-connected people to start from, for tools that are empty until someone is picked. */
export async function StarterLinks({ hrefFor }: Props) {
  const people = await apiGet<{ items: PersonSummary[] }>("/persons?limit=8&sort=notable").catch(
    () => null,
  );
  if (!people?.items.length) return null;
  return (
    <section className="mt-8" aria-labelledby="starters">
      <h2 id="starters" className="text-lg">
        Bắt đầu với một nhân vật có nhiều quan hệ
      </h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {people.items.map((p) => (
          <li key={p.id}>
            <Link
              href={hrefFor(p.slug)}
              className="bg-card text-foreground hover:border-foreground inline-flex h-10 items-center rounded-lg border px-3.5 text-sm font-medium no-underline hover:no-underline"
            >
              {p.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
