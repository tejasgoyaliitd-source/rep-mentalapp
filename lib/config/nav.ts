import {
  BookOpen,
  Dumbbell,
  Gauge,
  MessageSquarePlus,
  Unplug,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: "/" | "/ask" | "/fitness" | "/unplugged" | "/journal";
  label: string;
  /** Shorter label for the mobile bottom nav. */
  shortLabel: string;
  icon: LucideIcon;
}

/** Single source of truth for the sidebar and the mobile bottom nav. */
export const navItems: NavItem[] = [
  { href: "/", label: "Today's gym", shortLabel: "Gym", icon: Dumbbell },
  { href: "/ask", label: "Ask", shortLabel: "Ask", icon: MessageSquarePlus },
  { href: "/fitness", label: "Thinking fitness", shortLabel: "Fitness", icon: Gauge },
  { href: "/unplugged", label: "Unplugged rep", shortLabel: "Unplugged", icon: Unplug },
  { href: "/journal", label: "Journal", shortLabel: "Journal", icon: BookOpen },
];

export function isActive(pathname: string, href: NavItem["href"]): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
