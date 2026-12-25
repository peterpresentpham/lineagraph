import { cn } from "@lineagraph/ui";

const tones = [
  "bg-accent text-accent-foreground",
  "bg-info/12 text-info",
  "bg-warning/15 text-warning",
] as const;

const sizes = {
  sm: "size-10 rounded-md text-sm",
  md: "size-12 rounded-lg text-base",
  lg: "size-20 rounded-xl text-4xl",
} as const;

type Props = { name: string; seed?: string; size?: keyof typeof sizes; className?: string };

// Avatar with the initials of the last two words: Vietnamese names share the family name and often
// the last word too (Lê Thái Tông, Lê Thánh Tông), so one letter would repeat all over a list. The tone is derived from `seed` so the same entity keeps its colour.
export function Monogram({ name, seed = name, size = "md", className }: Props) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(-2)
      .map((word) => word.charAt(0).toLocaleUpperCase("vi"))
      .join("") || "?";
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center font-serif font-semibold transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110",
        tones[hash % tones.length],
        sizes[size],
        className,
      )}
    >
      {initials}
    </span>
  );
}
