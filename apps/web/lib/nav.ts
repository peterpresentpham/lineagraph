import {
  CalendarDays,
  GitFork,
  History,
  Landmark,
  Network,
  Route,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** One line on what the page does, shown in the "Khám phá" menu. */
  hint: string;
  /** Always visible in the bar on a wide screen; the others sit in the "Khám phá" menu. */
  main?: boolean;
  /** Extra path prefixes that belong to this section (a person page sits under "Nhân vật"). */
  also?: string[];
};

export const nav: NavItem[] = [
  {
    href: "/persons",
    label: "Nhân vật",
    icon: Users,
    hint: "Tra cứu theo tên, năm sinh",
    main: true,
    also: ["/person/"],
  },
  {
    href: "/polities",
    label: "Chính thể",
    icon: Landmark,
    hint: "Triều đại, vương quốc, chính quyền",
    main: true,
    also: ["/polity/"],
  },
  {
    href: "/events",
    label: "Sự kiện",
    icon: Swords,
    hint: "Trận đánh, hiệp ước, lễ đăng quang",
    main: true,
    also: ["/event/"],
  },
  {
    href: "/timeline",
    label: "Dòng thời gian",
    icon: History,
    hint: "Ai sống cùng thời với ai",
    main: true,
  },
  {
    href: "/relations",
    label: "Tìm quan hệ",
    icon: Route,
    hint: "Hai người có họ hàng thế nào",
    main: true,
  },
  { href: "/tree", label: "Cây gia phả", icon: GitFork, hint: "Tổ tiên và con cháu, từng đời" },
  { href: "/graph", label: "Sơ đồ quan hệ", icon: Network, hint: "Mạng lưới quanh một người" },
  { href: "/thu-thach", label: "Thử thách", icon: Trophy, hint: "Mỗi ngày nối hai nhân vật" },
  {
    href: "/hom-nay",
    label: "Hôm nay",
    icon: CalendarDays,
    hint: "Ngày này trong lịch sử",
  },
];

/** Whether the current path is inside this nav section, detail pages included. */
export const isActive = (pathname: string | null, item: NavItem) =>
  !!pathname && [item.href, ...(item.also ?? [])].some((p) => pathname.startsWith(p));
