"use client";

import { ArrowRight, BookOpenCheck, Flame, RotateCcw, Target, TrendingUp } from "lucide-react";
import Link from "next/link";

import { DriftNudge } from "@/components/gym/drift-nudge";
import { InfoTip } from "@/components/shared/info-tip";
import { MuscleBadge } from "@/components/shared/muscle-badge";
import { ProgressRing } from "@/components/shared/progress-ring";
import { Button } from "@/components/ui/button";
import { MUSCLE_COPY, SUGGESTED_ASK } from "@/lib/config/muscles";
import { useUserData } from "@/lib/hooks/use-user-data";
import { isDue } from "@/lib/recall/fsrs";
import {
  activeDays,
  habitStrength,
  lastTrainedByMuscle,
  repsOnly,
  SCORING,
  streak,
  weakestMuscle,
  weeklyCounts,
} from "@/lib/scoring";
import { cn } from "@/lib/utils";
import type { Muscle, Task } from "@/types";
import { DB_ENUMS } from "@/types/enums";

const MUSCLES = DB_ENUMS.muscle as readonly Muscle[];

export function taskHref(t: Task): string {
  if (t.status === "first_thought" || t.status === "skipped") return `/task/${t.id}/think`;
  if (t.status === "sparring") return `/task/${t.id}/spar`;
  return `/task/${t.id}/compare`;
}

const STATUS_LABEL: Record<Task["status"], string> = {
  first_thought: "First thought",
  sparring: "Sparring",
  comparing: "Comparing",
  owning: "Owning",
  done: "Done",
  skipped: "Skipped",
  abandoned: "Left",
};

export function HomeSkeleton() {
  return (
    <div className="animate-pulse space-y-5" aria-label="Loading your gym">
      <div className="h-9 w-56 rounded-lg bg-muted" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 rounded-xl bg-muted" />
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-32 rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}

export function HomeScreen() {
  const s = useUserData();
  if (s.status === "loading") return <HomeSkeleton />;
  if (s.status === "error") {
    return (
      <div
        className="mx-auto mt-10 max-w-md rounded-xl bg-surface p-8 text-center shadow-card ring-1 ring-border"
        role="alert"
      >
        <p className="font-semibold">Couldn&apos;t load your gym</p>
        <Button variant="outline" className="mt-4" onClick={s.retry}>
          <RotateCcw aria-hidden /> Try again
        </Button>
      </div>
    );
  }

  const { tasks, attempts, cards, snapshots, user } = s.data;
  const now = new Date();
  const target = SCORING.weeklyTargetPerMuscle;
  const counts = weeklyCounts(tasks, attempts, now);
  const days = activeDays(tasks, attempts);
  const currentStreak = streak(days, now);
  const habit = habitStrength(days, now);
  const weakest = weakestMuscle(counts, lastTrainedByMuscle(tasks, attempts));
  const due = cards.filter((c) => isDue(c.fsrs_state, now)).length;
  const drift = snapshots.at(-1)?.drift ?? 0;
  const done = MUSCLES.reduce((n, m) => n + Math.min(counts[m], target), 0);
  const recent = repsOnly(tasks, attempts).slice(0, 5);
  const firstName = user?.name ?? "there";

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-brand uppercase">
            {done} of {target * MUSCLES.length} reps this week
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight md:text-3xl">
            Today&apos;s gym
          </h1>
          <p className="mt-2 text-muted-foreground">
            Hey {firstName}. Six thinking muscles, tracked like a gym log. Ek rep pehle, phir AI.
          </p>
        </div>
        <Button asChild size="lg" className="h-11 rounded-xl px-5">
          <Link href="/ask">
            Start a rep <ArrowRight aria-hidden />
          </Link>
        </Button>
      </div>

      <DriftNudge drift={drift} />

      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <div className="rounded-xl bg-surface p-3 shadow-card ring-1 ring-border sm:p-5">
          <p className="flex items-center gap-1 text-xs text-muted-foreground sm:gap-1.5 sm:text-sm">
            <Flame className="size-4 text-warning" aria-hidden /> Streak
            <InfoTip text="Days in a row with at least one rep. Counts until the end of today, so it doesn't break before you've trained." />
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums sm:text-2xl">
            {currentStreak} {currentStreak === 1 ? "day" : "days"}
          </p>
        </div>
        <div className="rounded-xl bg-surface p-3 shadow-card ring-1 ring-border sm:p-5">
          <p className="flex items-center gap-1 text-xs text-muted-foreground sm:gap-1.5 sm:text-sm">
            <TrendingUp className="size-4 text-brand" aria-hidden /> Habit strength
            <InfoTip text="0–100. Each active day moves it 10% closer to 100, each missed day 10% closer to 0. One missed day dents it; it doesn't reset like a streak." />
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums sm:text-2xl">{habit}</p>
        </div>
        <Link
          href="/recall"
          className="group rounded-xl bg-surface p-3 shadow-card ring-1 ring-border transition-colors hover:ring-brand/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:p-5"
        >
          <p className="flex items-center gap-1 text-xs text-muted-foreground sm:gap-1.5 sm:text-sm">
            <BookOpenCheck className="size-4 text-brand" aria-hidden />
            <span>
              <span className="hidden sm:inline">Recall </span>cards due
            </span>
          </p>
          <p className="mt-1 flex items-center justify-between text-lg font-semibold tabular-nums sm:text-2xl">
            {due}
            <span className="hidden text-sm font-medium text-brand group-hover:underline sm:inline">
              {due ? "Review" : "All caught up"}
            </span>
          </p>
        </Link>
      </div>

      <section
        aria-label="Weakest muscle today"
        className="flex flex-col gap-4 rounded-xl bg-brand-soft p-5 ring-1 ring-brand/20 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-brand-soft-foreground uppercase">
            <Target className="size-4" aria-hidden /> Weakest muscle today
          </p>
          <p className="mt-1 text-lg font-semibold">
            {MUSCLE_COPY[weakest].name}: {counts[weakest]}/{target} this week
          </p>
          <p className="text-sm text-brand-soft-foreground/80">Try: “{SUGGESTED_ASK[weakest]}”</p>
        </div>
        <Button asChild className="h-11 rounded-xl px-5">
          <Link href={`/ask?q=${encodeURIComponent(SUGGESTED_ASK[weakest])}`}>
            Start a {MUSCLE_COPY[weakest].name.toLowerCase()} rep <ArrowRight aria-hidden />
          </Link>
        </Button>
      </section>

      <section aria-label="Thinking muscles" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {MUSCLES.map((m) => {
          const n = counts[m];
          return (
            <Link
              key={m}
              href={`/ask?q=${encodeURIComponent(SUGGESTED_ASK[m])}`}
              className={cn(
                "flex items-center gap-4 rounded-xl bg-surface p-5 shadow-card ring-1 ring-border transition-colors hover:ring-brand/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                m === weakest && "ring-brand/40",
              )}
            >
              <ProgressRing
                value={Math.min(n, target)}
                max={target}
                label={`${MUSCLE_COPY[m].name}: ${n} of ${target} reps this week`}
              />
              <div className="min-w-0">
                <p className="font-semibold">{MUSCLE_COPY[m].name}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">{MUSCLE_COPY[m].blurb}</p>
                <p className="mt-1 text-xs font-medium text-brand">
                  {n >= target ? "Done this week" : `${target - n} left`}
                </p>
              </div>
            </Link>
          );
        })}
      </section>

      <section aria-label="Last 5 reps">
        <h2 className="font-semibold">Last 5 reps</h2>
        {recent.length ? (
          <ul className="mt-3 divide-y divide-border rounded-xl bg-surface shadow-card ring-1 ring-border">
            {recent.map((t) => (
              <li key={t.id}>
                <Link
                  href={taskHref(t)}
                  className="flex flex-col gap-1.5 px-4 py-3 hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="min-w-0 truncate text-[15px]">{t.raw_ask}</span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                    {t.muscle ? <MuscleBadge muscle={t.muscle} /> : null}
                    {STATUS_LABEL[t.status]} ·{" "}
                    {new Date(t.created_at).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-3 rounded-xl border border-dashed border-border bg-surface px-6 py-10 text-center">
            <p className="font-medium">No reps yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Your first one takes about two minutes.
            </p>
            <Button asChild className="mt-4 h-11 rounded-xl">
              <Link href="/ask">Start your first rep</Link>
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
