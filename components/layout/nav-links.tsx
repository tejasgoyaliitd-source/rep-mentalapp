"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { isActive, navItems } from "@/lib/config/nav";
import { cn } from "@/lib/utils";

/** Vertical links for the desktop sidebar. */
export function SidebarLinks() {
  const pathname = usePathname();

  return (
    <ul className="flex flex-col gap-1">
      {navItems.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-4.5" aria-hidden />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Horizontal tabs for the mobile bottom nav. */
export function BottomNavLinks() {
  const pathname = usePathname();

  return (
    <ul className="grid grid-cols-5">
      {navItems.map(({ href, shortLabel, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors",
                active ? "text-brand" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-5" aria-hidden />
              {shortLabel}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
