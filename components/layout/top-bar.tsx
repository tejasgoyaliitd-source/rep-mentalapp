"use client";

import { Flame } from "lucide-react";
import Link from "next/link";

import { Logo } from "@/components/layout/logo";
import { useRepository } from "@/lib/db/provider";
import { useUserData } from "@/lib/hooks/use-user-data";
import { activeDays, streak } from "@/lib/scoring";

export function TopBar() {
  const { state } = useRepository();
  // Nobody is "in" until they pick the demo or sign in: the landing page shouldn't greet Tejas.
  const entered = state.status === "ready" && state.entered;
  // Don't load anyone's data on the landing page.
  const s = useUserData(entered);
  const ready = s.status === "ready" && entered;
  const name = ready ? (s.data.user?.name ?? "") : "";
  const days = ready ? streak(activeDays(s.data.tasks, s.data.attempts), new Date()) : null;

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 md:px-10">
        <div className="md:hidden">
          <Logo />
        </div>
        <p className="hidden text-sm text-muted-foreground md:block">
          {name ? `Hey ${name}, ready for a rep?` : "Ready for a rep?"}
        </p>

        <div className="flex items-center gap-3">
          {days !== null ? (
            <div
              className="flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1.5 text-sm font-medium text-brand-soft-foreground"
              title={`${days}-day streak`}
            >
              <Flame className="size-4 text-warning" aria-hidden />
              <span className="tabular-nums">{days}</span>
              <span className="hidden sm:inline">day streak</span>
            </div>
          ) : null}
          {name ? (
            <Link
              href="/settings"
              aria-label={`Settings for ${name}`}
              className="flex items-center gap-2 rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span
                className="flex size-8 items-center justify-center rounded-full bg-brand text-sm font-semibold text-brand-foreground uppercase"
                aria-hidden
              >
                {name.charAt(0)}
              </span>
              <span className="hidden text-sm font-medium sm:inline">{name}</span>
            </Link>
          ) : null}
        </div>
      </div>
    </header>
  );
}
