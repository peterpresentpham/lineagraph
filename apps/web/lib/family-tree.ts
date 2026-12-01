import type { FamilyTreeData } from "@lineagraph/ui/graph";
import { PUBLIC_API_URL } from "./site";

export type TreeOptions = { up: number; down: number };
export const DEFAULT_TREE_OPTIONS: TreeOptions = { up: 3, down: 3 };

// A request that never answers would leave the tree on "loading" forever.
const TIMEOUT_MS = 15_000;

export class TreeRequestError extends Error {
  constructor(public status: number) {
    super(`The family tree request failed with ${status}`);
  }
}

/** Throws TreeRequestError when the API answers with an error, and whatever fetch throws. */
export async function fetchFamilyTree(
  slug: string,
  { up, down }: TreeOptions,
  signal: AbortSignal,
): Promise<FamilyTreeData> {
  const res = await fetch(
    `${PUBLIC_API_URL}/nodes/${encodeURIComponent(slug)}/family-tree?up=${up}&down=${down}`,
    { signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]) },
  );
  if (!res.ok) throw new TreeRequestError(res.status);
  return (await res.json()) as FamilyTreeData;
}

export function treeErrorMessage(error: unknown): string {
  const status = error instanceof TreeRequestError ? error.status : null;
  if (status === 409) {
    return "Dữ liệu cha mẹ – con của gia đình này bị lặp vòng, nên chưa dựng được cây.";
  }
  if (status === 404) return "Không tìm thấy nhân vật này.";
  return "Không tải được cây gia phả. Bạn hãy thử lại sau.";
}

/** start() returns a check that is true only until the next start(). */
export function createLatestGuard(): { start(): () => boolean } {
  let latest = 0;
  return {
    start() {
      const mine = ++latest;
      return () => mine === latest;
    },
  };
}

export function generationLabel(generation: number): string {
  if (generation === 0) return "Cùng đời với trung tâm";
  return `${Math.abs(generation)} đời ${generation < 0 ? "trên" : "dưới"}`;
}

type Person = FamilyTreeData["people"][number];

export type ListedPerson = {
  person: Person;
  /** Names, followed by what is special about the relation: "Trịnh Tùng (nuôi)". */
  parents: string[];
  spouses: string[];
};

/** The tree as text: generations from the oldest, each person with their parents and spouses. */
export function familyList(
  tree: FamilyTreeData,
): { generation: number; label: string; people: ListedPerson[] }[] {
  const names = new Map(tree.people.map((p) => [p.id, p.name]));
  // Several rows can say the same thing; together they are in dispute only if all of them are.
  const relatives = (links: { id: string; remark: string; disputed: boolean }[]) => {
    const merged = new Map<string, { name: string; remark: string; disputed: boolean }>();
    for (const { id, remark, disputed } of links) {
      const key = `${id}${remark}`;
      const known = merged.get(key);
      merged.set(key, {
        name: names.get(id) ?? "",
        remark,
        disputed: disputed && (known?.disputed ?? true),
      });
    }
    return [...merged.values()].map(
      ({ name, remark, disputed }) => `${name}${remark}${disputed ? " (còn tranh cãi)" : ""}`,
    );
  };
  const remarks: Record<string, string> = { adoptive: " (nuôi)", step: " (kế)" };

  const listed = (person: Person): ListedPerson => ({
    person,
    parents: relatives(
      tree.edges
        .filter((e) => e.type === "parent_of" && e.target === person.id)
        .map((e) => ({
          id: e.source,
          remark: remarks[e.variant ?? ""] ?? "",
          disputed: e.disputed,
        })),
    ),
    spouses: relatives(
      tree.edges
        .filter((e) => e.type === "spouse_of" && [e.source, e.target].includes(person.id))
        .map((e) => ({
          id: e.source === person.id ? e.target : e.source,
          remark: "",
          disputed: e.disputed,
        })),
    ),
  });

  const generations = [...new Set(tree.people.map((p) => p.generation))].sort((a, b) => a - b);
  return generations.map((generation) => ({
    generation,
    label: generationLabel(generation),
    people: tree.people.filter((p) => p.generation === generation).map(listed),
  }));
}
