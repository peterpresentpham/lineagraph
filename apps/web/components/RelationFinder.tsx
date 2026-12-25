import Link from "next/link";
import { ArrowLeftRight } from "lucide-react";
import { Button } from "@lineagraph/ui";
import { NodePicker } from "@/components/NodePicker";

type Picked = { slug: string; name: string };

type Props = {
  a?: Picked;
  b?: Picked;
  /** Address of the same search with both ends exchanged. */
  swapHref?: string;
  /** The search options; left out where the form is only an entry point (home page). */
  options?: { disputed: boolean; neutralTerms: boolean };
};

/** "How are these two related?": the form behind /relations. */
export function RelationFinder({ a, b, swapHref, options }: Props) {
  return (
    <form action="/relations" className="surface p-5 sm:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end">
        <NodePicker key={`a-${a?.slug}`} name="a" label="Người thứ nhất" initial={a} />
        {swapHref && (
          <Button asChild variant="ghost" size="icon" className="size-11 self-center md:self-end">
            <Link href={swapHref} aria-label="Đổi chỗ hai người" title="Đổi chỗ hai người">
              <ArrowLeftRight className="max-md:rotate-90" />
            </Link>
          </Button>
        )}
        <NodePicker key={`b-${b?.slug}`} name="b" label="Người thứ hai" initial={b} />
        <Button type="submit" className="h-11 px-6 text-base">
          Tìm quan hệ
        </Button>
      </div>
      {options && (
        <div className="mt-3 flex flex-col gap-x-8 border-t pt-2 text-sm lg:flex-row">
          <Option name="disputed" value="1" checked={options.disputed}>
            Tính cả quan hệ còn tranh cãi
          </Option>
          <Option name="terms" value="neutral" checked={options.neutralTerms}>
            Gọi trung tính, không phân nội/ngoại, bác/chú/cô (hợp với gia đình ngoài Việt Nam)
          </Option>
        </div>
      )}
    </form>
  );
}

type OptionProps = { name: string; value: string; checked: boolean; children: React.ReactNode };

function Option({ name, value, checked, children }: OptionProps) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
      <input
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={checked}
        className="size-4.5 shrink-0"
      />
      {children}
    </label>
  );
}
