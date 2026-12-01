"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@lineagraph/ui";
import type { FamilyTreeData } from "@lineagraph/ui/graph";
import {
  DEFAULT_TREE_OPTIONS,
  createLatestGuard,
  fetchFamilyTree,
  treeErrorMessage,
} from "@/lib/family-tree";
import { FamilyTreeList } from "./FamilyTreeList";
import { NodePicker } from "./NodePicker";
import { renderNodeLink } from "./renderNodeLink";

const FamilyTree = dynamic(() => import("@lineagraph/ui/graph").then((m) => m.FamilyTree), {
  ssr: false,
  loading: () => (
    <div className="text-muted-foreground grid h-96 place-items-center rounded-2xl border">
      Đang dựng cây gia phả...
    </div>
  ),
});

const LIST_ID = "danh-sach-gia-pha";
const GENERATIONS = [0, 1, 2, 3, 4, 5, 6];
// Outside the component: the picker would search again for every new array.
const PEOPLE_ONLY: "person"[] = ["person"];

type Props = {
  initial?: { slug: string; name: string };
  /** Why the link's own person could not be opened. */
  initialStatus?: "not-found" | "error";
};

const statusMessage = {
  "not-found": "Không tìm thấy nhân vật này.",
  error: "Không tải được dữ liệu. Bạn hãy thử lại sau.",
};

/** What the viewer should know about the tree on screen, besides the tree itself. */
function treeNotice({ people, truncated }: FamilyTreeData): string | null {
  if (truncated) return "Cây đã đạt giới hạn 100 người nên chưa hiện hết.";
  if (people.length > 1) return null;
  return people[0]?.hasMoreRelatives
    ? "Còn người thân chưa hiện với số đời đang chọn."
    : "Chưa có dữ liệu gia đình của người này.";
}

// Pick someone and how many generations to show; see their family as a tree and as text. The pages
// key this component by person, so choosing someone else starts over with the default generations.
export function FamilyTreeExplorer({ initial, initialStatus }: Props) {
  const router = useRouter();
  const slug = initial?.slug;
  const [options, setOptions] = useState(DEFAULT_TREE_OPTIONS);
  const [tree, setTree] = useState<FamilyTreeData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(slug));
  const [guard] = useState(createLatestGuard);

  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    const isCurrent = guard.start();
    setLoading(true);
    fetchFamilyTree(slug, options, controller.signal)
      .then((data) => {
        if (!isCurrent()) return;
        setTree(data);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        // An aborted request is a newer one taking over, not an error to show.
        if (!isCurrent() || controller.signal.aborted) return;
        setTree(null);
        setError(treeErrorMessage(err));
        setLoading(false);
      });
    return () => controller.abort();
  }, [slug, options, guard]);

  let notice: string | null;
  if (!slug) {
    notice = initialStatus ? statusMessage[initialStatus] : "Chọn một nhân vật để xem cây gia phả.";
  } else if (loading) notice = "Đang tải cây gia phả...";
  else notice = error ?? (tree && treeNotice(tree));

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div className="w-full max-w-md">
          <NodePicker
            name="person"
            label="Nhân vật ở trung tâm"
            kinds={PEOPLE_ONLY}
            initial={initial}
            // Not history.replaceState: this route has the person in its path, so Next would
            // bring back the previous person when the viewer comes back to this address.
            onSelect={(r) => router.replace(`/tree/${encodeURIComponent(r.slug)}`)}
          />
        </div>
        {slug && (
          <>
            <GenerationSelect
              label="Số đời trên"
              value={options.up}
              onChange={(up) => setOptions((o) => ({ ...o, up }))}
            />
            <GenerationSelect
              label="Số đời dưới"
              value={options.down}
              onChange={(down) => setOptions((o) => ({ ...o, down }))}
            />
          </>
        )}
      </div>
      {/* Always there, so that screen readers announce what changes inside. */}
      <p role="status" className={notice ? "mb-4 rounded-xl border px-4 py-3 text-sm" : undefined}>
        {notice}
        {initialStatus && (
          <>
            {" "}
            <Link href="/persons">Xem danh sách nhân vật</Link>
          </>
        )}
      </p>
      {tree && (
        // The tree stays while other generations load, rather than flash.
        <div aria-busy={loading} className={cn("transition-opacity", loading && "opacity-50")}>
          <p className="text-muted-foreground mb-4 text-sm">
            Cây chỉ gồm quan hệ đã được ghi lại, nên có thể còn thiếu người.
          </p>
          <a
            href={`#${LIST_ID}`}
            className="focus:bg-card sr-only focus:not-sr-only focus:mb-4 focus:inline-block focus:rounded-lg focus:border focus:px-4 focus:py-2"
          >
            Bỏ qua sơ đồ, tới danh sách
          </a>
          <FamilyTree tree={tree} renderLink={renderNodeLink} />
          <FamilyTreeList id={LIST_ID} tree={tree} />
        </div>
      )}
    </>
  );
}

type GenerationSelectProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
};

function GenerationSelect({ label, value, onChange }: GenerationSelectProps) {
  return (
    <label className="text-muted-foreground flex flex-col gap-1 text-sm">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="border-input bg-background text-foreground focus-visible:ring-ring h-11 rounded-xl border px-3.5 outline-none focus-visible:ring-2"
      >
        {GENERATIONS.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}
