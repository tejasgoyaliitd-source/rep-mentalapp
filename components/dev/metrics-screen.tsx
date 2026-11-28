"use client";

import { InfoTip } from "@/components/shared/info-tip";
import { useUserData } from "@/lib/hooks/use-user-data";
import { productMetrics } from "@/lib/scoring";

const pct = (v: number | null) => (v === null ? "–" : `${v}%`);

/** Dev-only: the numbers I'd put on a dashboard, computed from whichever repo is active. */
export function MetricsScreen() {
  const s = useUserData();
  if (s.status !== "ready") return <p className="text-sm text-muted-foreground">Loading…</p>;
  const m = productMetrics(s.data.tasks, s.data.attempts, new Date());
  const tiles = [
    [
      "Independence ratio",
      pct(m.independenceRatio),
      "Thinking tasks with a real first attempt (not skipped) ÷ all thinking tasks.",
    ],
    [
      "Hurry rate",
      pct(m.hurryRate),
      "Thinking tasks where the user tapped “I'm in a hurry” ÷ all thinking tasks.",
    ],
    [
      "First-thought gate drop-off",
      pct(m.gateDropOff),
      "Thinking tasks that stopped at the first-thought screen (never unlocked, never skipped) ÷ all thinking tasks.",
    ],
    [
      "Thinking tasks",
      String(m.thinkingTasks),
      "All tasks the classifier (or an override) marked as thinking.",
    ],
  ] as const;
  const max = Math.max(1, ...m.weekly.map((w) => w.reps));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold tracking-wider text-brand uppercase">Dev only</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Key metrics</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          For the current user only: Row Level Security means the browser can&apos;t read other
          users. A cross-user view needs a server job with the service role (or PostHog).
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map(([label, value, help]) => (
          <div key={label} className="rounded-xl bg-surface p-4 shadow-card ring-1 ring-border">
            <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
              {label} <InfoTip text={help} />
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </div>
      <section
        aria-label="Weekly thought-first reps"
        className="rounded-xl bg-surface p-5 shadow-card ring-1 ring-border"
      >
        <h2 className="flex items-center gap-1 text-sm font-semibold">
          Weekly thought-first reps{" "}
          <InfoTip text="Reps per week (Monday start): thinking task + real first attempt, not skipped. North-star metric." />
        </h2>
        <ul className="mt-4 space-y-2">
          {m.weekly.map((w) => (
            <li key={w.week} className="flex items-center gap-3 text-sm">
              <span className="w-24 shrink-0 text-muted-foreground tabular-nums">{w.week}</span>
              <span
                className="h-3 rounded-full bg-brand"
                style={{ width: `${(w.reps / max) * 70}%` }}
                aria-hidden
              />
              <span className="tabular-nums">{w.reps}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
