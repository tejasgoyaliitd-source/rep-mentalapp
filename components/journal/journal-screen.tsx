"use client";

import { RotateCcw, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { MuscleBadge } from "@/components/shared/muscle-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MUSCLE_COPY } from "@/lib/config/muscles";
import { useUserData } from "@/lib/hooks/use-user-data";
import { cn } from "@/lib/utils";
import type { Muscle } from "@/types";
import { DB_ENUMS } from "@/types/enums";

const MUSCLES = DB_ENUMS.muscle as readonly Muscle[];

export function JournalScreen() {
  const s = useUserData();
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState<Muscle | null>(null);

  if (s.status === "loading") {
    return (
      <div className="animate-pulse space-y-3" aria-label="Loading your journal">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-xl bg-muted" />
        ))}
      </div>
    );
  }
  if (s.status === "error") {
    return (
      <div
        className="mx-auto mt-10 max-w-md rounded-xl bg-surface p-8 text-center ring-1 ring-border"
        role="alert"
      >
        <p className="font-semibold">Couldn&apos;t load your journal</p>
        <Button variant="outline" className="mt-4" onClick={s.retry}>
          <RotateCcw aria-hidden /> Try again
        </Button>
      </div>
    );
  }

  const tasks = new Map(s.data.tasks.map((t) => [t.id, t]));
  const entries = s.data.comparisons
    .filter((c) => c.takeaway && tasks.has(c.task_id))
    .map((c) => ({ c, t: tasks.get(c.task_id)! }))
    .sort((a, b) => b.t.created_at.localeCompare(a.t.created_at));
  const q = query.trim().toLowerCase();
  const shown = entries.filter(
    ({ c, t }) =>
      (!muscle || t.muscle === muscle) &&
      (!q || `${c.takeaway} ${t.raw_ask}`.toLowerCase().includes(q)),
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold tracking-wider text-brand uppercase">Your log</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight md:text-3xl">Journal</h1>
        <p className="mt-2 text-muted-foreground">
          Every takeaway you&apos;ve owned. These come back as recall cards.
        </p>
      </div>

      <div className="space-y-3">
        <div className="relative max-w-md">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search takeaways…"
            aria-label="Search takeaways"
            className="h-11 bg-surface pl-9 text-base md:text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by muscle">
          {[null, ...MUSCLES].map((m) => (
            <button
              key={m ?? "all"}
              type="button"
              aria-pressed={muscle === m}
              onClick={() => setMuscle(m)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                muscle === m
                  ? "border-brand bg-brand text-brand-foreground"
                  : "border-border bg-surface hover:bg-brand-soft",
              )}
            >
              {m ? MUSCLE_COPY[m].name : "All"}
            </button>
          ))}
        </div>
      </div>

      {shown.length ? (
        <ul className="space-y-3">
          {shown.map(({ c, t }) => (
            <li key={c.id}>
              <Link
                href={`/task/${t.id}/compare`}
                className="block rounded-xl bg-surface p-5 shadow-card ring-1 ring-border transition-colors hover:ring-brand/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <p className="text-[15px] leading-snug font-medium">{c.takeaway}</p>
                <p className="mt-2 line-clamp-1 text-sm text-muted-foreground">{t.raw_ask}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  {t.muscle ? <MuscleBadge muscle={t.muscle} /> : null}
                  <span>
                    {new Date(t.created_at).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    })}
                  </span>
                  <span>· originality {c.originality}%</span>
                  <span>· ownership {c.ownership}%</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-xl border border-dashed border-border bg-surface px-6 py-14 text-center">
          <p className="font-medium">
            {entries.length ? "No takeaways match that" : "Your journal is empty, for now"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {entries.length
              ? "Try another word or muscle."
              : "Finish a rep in your own words and your takeaway lands here."}
          </p>
        </div>
      )}
    </div>
  );
}
