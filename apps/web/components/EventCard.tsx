import Link from "next/link";
import {
  CalendarDays,
  CloudLightning,
  Crown,
  Flag,
  Flame,
  Handshake,
  Heart,
  Landmark,
  LogOut,
  Shield,
  Skull,
  Swords,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@lineagraph/ui";
import type { EventSummary } from "@/lib/types";

const icons: Record<string, LucideIcon> = {
  battle: Swords,
  siege: Shield,
  war: Flag,
  treaty: Handshake,
  coronation: Crown,
  abdication: LogOut,
  rebellion: Flame,
  marriage: Heart,
  founding: Landmark,
  assassination: Skull,
  disaster: CloudLightning,
};

type Dated = Pick<EventSummary, "start" | "end">;

export const eventDates = (event: Dated) =>
  event.start || event.end
    ? `${event.start?.label ?? "?"}${event.end ? ` – ${event.end.label}` : ""}`
    : "Chưa rõ thời gian";

// The calendar is named on the event's own page; on a card it would drown the date.
const shortDates = (event: Dated) => eventDates(event).replaceAll(" (lịch Julius)", "");

type Props = {
  event: EventSummary;
  /** Sits on the line of EventTimeline, with its icon as the marker. */
  onLine?: boolean;
};

export function EventCard({ event, onLine }: Props) {
  const Icon = icons[event.eventType] ?? CalendarDays;
  return (
    <Link
      href={`/event/${event.slug}`}
      className={cn(
        "group flex gap-4 no-underline hover:no-underline",
        !onLine && "surface-interactive p-5",
      )}
    >
      <span
        className={cn(
          "bg-accent text-primary grid size-10 shrink-0 place-items-center rounded-full transition-[scale,background-color,color] duration-300 group-hover:scale-110",
          onLine &&
            "bg-background group-hover:bg-primary group-hover:text-primary-foreground border-primary mt-4 border",
        )}
      >
        <Icon className="size-4.5" aria-hidden />
      </span>
      <span className={cn("min-w-0 flex-1", onLine && "surface-interactive px-5 py-4")}>
        <span className="text-primary block font-serif text-lg font-semibold">
          {shortDates(event)}
        </span>
        <span className="text-foreground block font-serif text-xl font-semibold leading-snug">
          {event.name}
        </span>
        <span className="text-muted-foreground mt-1 block text-sm">
          {[
            // "Khác" (other) would tell the reader nothing.
            event.eventType !== "other" && event.eventTypeLabel,
            event.place?.name,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
    </Link>
  );
}
