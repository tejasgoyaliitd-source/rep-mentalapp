"use client";

import { ArrowRight, RotateCcw } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";

import { InfoTip } from "@/components/shared/info-tip";
import { Button } from "@/components/ui/button";
import { useUserData } from "@/lib/hooks/use-user-data";
import { isDue } from "@/lib/recall/fsrs";
import {
  brierScore,
  calibrationCurve,
  daysBetween,
  DIMENSIONS,
  forecastsFrom,
  SCORING,
} from "@/lib/scoring";
import type { FitnessDimension, ProfileSnapshot } from "@/types";

const DIM_COPY: Record<FitnessDimension, { label: string; help: string }> = {
  autonomy: {
    label: "Autonomy",
    help: "How much you think before (and without) AI: 100 minus hint costs per rep, 0 for skipped reps. Moving average.",
  },
  depth: {
    label: "Depth",
    help: "How real your first attempts are: the depth judge's 0–3 score, scaled to 100. Not length.",
  },
  originality: {
    label: "Originality",
    help: "Share of your points that a blind AI answer to the same question didn't come up with.",
  },
  verification: {
    label: "Verification",
    help: "How often you push back on or question the AI while sparring.",
  },
  calibration: {
    label: "Calibration",
    help: "How well your confidence matches reality. 0 = no better than always saying 50%, 100 = perfect.",
  },
  retention: {
    label: "Retention",
    help: "Chance you'd recall your takeaways today, averaged across recall cards (FSRS memory model).",
  },
};

// Chart colours come from the CSS tokens, never hardcoded.
const C = {
  brand: "var(--color-brand)",
  soft: "var(--color-chart-4)",
  grid: "var(--color-border)",
  muted: "var(--color-muted-foreground)",
  warn: "var(--color-warning)",
};
const axis = { fontSize: 12, fill: C.muted };

function Panel({
  title,
  help,
  children,
  className = "",
}: {
  title: string;
  help: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label={title}
      className={`rounded-xl bg-surface p-5 shadow-card ring-1 ring-border ${className}`}
    >
      <h2 className="flex items-center gap-1.5 text-sm font-semibold">
        {title} <InfoTip text={help} />
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function nearest(
  snapshots: ProfileSnapshot[],
  daysAgo: number,
  now: Date,
): ProfileSnapshot | undefined {
  return [...snapshots].sort(
    (a, b) =>
      Math.abs(daysBetween(new Date(`${a.date}T12:00:00`), now) - daysAgo) -
      Math.abs(daysBetween(new Date(`${b.date}T12:00:00`), now) - daysAgo),
  )[0];
}

const shortDate = (d: string) =>
  new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });

export function FitnessScreen() {
  const s = useUserData();
  if (s.status === "loading") {
    return (
      <div className="grid animate-pulse gap-5 lg:grid-cols-2" aria-label="Loading your fitness">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-72 rounded-xl bg-muted" />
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
        <p className="font-semibold">Couldn&apos;t load your fitness</p>
        <Button variant="outline" className="mt-4" onClick={s.retry}>
          <RotateCcw aria-hidden /> Try again
        </Button>
      </div>
    );
  }

  const { snapshots, unplugged, attempts, comparisons, cards } = s.data;
  const now = new Date();
  const latest = snapshots.at(-1);
  if (!latest) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-surface px-6 py-16 text-center">
        <p className="font-semibold">Not enough reps to measure yet</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Finish one rep and your six scores show up here.
        </p>
        <Button asChild className="mt-4 h-11 rounded-xl">
          <Link href="/ask">Start a rep</Link>
        </Button>
      </div>
    );
  }
  const before = nearest(snapshots, 21, now) ?? latest;
  const radar = DIMENSIONS.map((d) => ({
    dim: DIM_COPY[d].label,
    now: latest[d],
    before: before[d],
  }));

  const recent = snapshots.filter(
    (x) => daysBetween(new Date(`${x.date}T12:00:00`), now) < SCORING.drift.longWindowDays,
  );
  const longAvg = recent.length
    ? Math.round(recent.reduce((t, x) => t + x.autonomy, 0) / recent.length)
    : 0;
  const autonomyLine = recent.map((x) => ({ date: shortDate(x.date), autonomy: x.autonomy }));

  const unpluggedLine = unplugged
    .filter((u) => u.clarity && u.depth && u.independence)
    .map((u) => ({
      date: shortDate(u.week),
      score:
        Math.round((((u.clarity ?? 0) + (u.depth ?? 0) + (u.independence ?? 0)) / 3) * 10) / 10,
    }));

  const forecasts = forecastsFrom(attempts, comparisons);
  const curve = calibrationCurve(forecasts);
  const brier = brierScore(forecasts);
  const due = cards.filter((c) => isDue(c.fsrs_state, now)).length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold tracking-wider text-brand uppercase">Your progress</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight md:text-3xl">Thinking fitness</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          A mirror, not a report card. Every number has a little ⓘ that says how it&apos;s worked
          out.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {DIMENSIONS.map((d) => {
          const delta = latest[d] - before[d];
          return (
            <div key={d} className="rounded-xl bg-surface p-4 shadow-card ring-1 ring-border">
              <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                {DIM_COPY[d].label} <InfoTip text={DIM_COPY[d].help} />
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{latest[d]}</p>
              <p className={`text-xs tabular-nums ${delta >= 0 ? "text-success" : "text-warning"}`}>
                {delta >= 0 ? "+" : ""}
                {delta} vs 3 weeks ago
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel
          title="Six dimensions: now vs 3 weeks ago"
          help="Each axis is 0–100. Teal = now, light = the snapshot closest to 21 days ago."
        >
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radar} outerRadius="72%">
                <PolarGrid stroke={C.grid} />
                <PolarAngleAxis dataKey="dim" tick={axis} />
                <Radar
                  name="3 weeks ago"
                  dataKey="before"
                  stroke={C.soft}
                  fill={C.soft}
                  fillOpacity={0.35}
                />
                <Radar
                  name="Now"
                  dataKey="now"
                  stroke={C.brand}
                  fill={C.brand}
                  fillOpacity={0.25}
                />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel
          title="Autonomy over time"
          help={`Drift = 4-week average autonomy minus 12-week average. Negative means leaning on AI more lately. Dashed line = your 12-week average (${longAvg}).`}
        >
          <p className="-mt-2 mb-2 text-sm">
            Drift{" "}
            <span
              className={`font-semibold tabular-nums ${latest.drift < 0 ? "text-warning" : "text-success"}`}
            >
              {latest.drift > 0 ? "+" : ""}
              {latest.drift}
            </span>{" "}
            <span className="text-muted-foreground">
              {latest.drift < 0
                ? "· a little below your usual, no stress"
                : "· on or above your usual"}
            </span>
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={autonomyLine} margin={{ left: -20, right: 8 }}>
                <CartesianGrid stroke={C.grid} vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={axis}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={24}
                />
                <YAxis domain={[0, 100]} tick={axis} tickLine={false} axisLine={false} />
                <ReferenceLine y={longAvg} stroke={C.muted} strokeDasharray="4 4" />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="autonomy"
                  stroke={C.brand}
                  strokeWidth={2.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel
          title="Unplugged rep score"
          help="Average of clarity, depth and independence (1–5) from the separate unplugged judge, which only sees the prompt and your answer."
        >
          {unpluggedLine.length ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={unpluggedLine} margin={{ left: -20, right: 8 }}>
                  <CartesianGrid stroke={C.grid} vertical={false} />
                  <XAxis dataKey="date" tick={axis} tickLine={false} axisLine={false} />
                  <YAxis
                    domain={[1, 5]}
                    ticks={[1, 2, 3, 4, 5]}
                    tick={axis}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip />
                  <Line
                    isAnimationActive={false}
                    type="monotone"
                    dataKey="score"
                    stroke={C.brand}
                    strokeWidth={2.5}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No unplugged reps yet.</p>
          )}
          <Link
            href="/unplugged"
            className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline"
          >
            This week&apos;s unplugged rep <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Panel>

        <Panel
          title="Calibration curve"
          help="Your reps grouped by how sure you were at the first thought, against how often the final was judged strong. On the dashed diagonal = well calibrated. Bubble size = number of reps."
        >
          <p className="-mt-2 mb-2 text-sm text-muted-foreground">
            Running Brier score{" "}
            <span className="font-semibold text-foreground tabular-nums">
              {brier === null ? "–" : brier.toFixed(2)}
            </span>{" "}
            (0 = perfect, 0.25 = coin flip) · {forecasts.length} reps
          </p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ left: -20, right: 8 }}>
                <CartesianGrid stroke={C.grid} />
                <XAxis
                  type="number"
                  dataKey="avgConfidence"
                  name="Confidence"
                  unit="%"
                  domain={[0, 100]}
                  tick={axis}
                />
                <YAxis
                  type="number"
                  dataKey="hitRate"
                  name="Strong"
                  unit="%"
                  domain={[0, 100]}
                  tick={axis}
                />
                <ZAxis type="number" dataKey="count" range={[60, 400]} name="Reps" />
                <ReferenceLine
                  segment={[
                    { x: 0, y: 0 },
                    { x: 100, y: 100 },
                  ]}
                  stroke={C.muted}
                  strokeDasharray="4 4"
                />
                <Tooltip cursor={false} />
                <Scatter isAnimationActive={false} data={curve} fill={C.brand} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <Link
        href="/recall"
        className="flex items-center justify-between rounded-xl bg-brand-soft p-5 ring-1 ring-brand/20 hover:ring-brand/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span>
          <span className="font-semibold">
            {due} recall {due === 1 ? "card" : "cards"} due
          </span>
          <span className="block text-sm text-brand-soft-foreground/80">
            Your takeaways come back right before you&apos;d forget them.
          </span>
        </span>
        <ArrowRight className="size-5 text-brand" aria-hidden />
      </Link>
    </div>
  );
}
