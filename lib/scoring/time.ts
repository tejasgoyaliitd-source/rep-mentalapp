import { SCORING } from "./config";

const DAY = 86_400_000;

/** Local YYYY-MM-DD. */
export function localDay(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Local midnight of the Monday of d's week. */
export function weekStart(d: Date): Date {
  const m = new Date(d);
  m.setHours(0, 0, 0, 0);
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return m;
}

/** Whole local days from a to b (b − a). */
export function daysBetween(a: Date, b: Date): number {
  const x = new Date(a);
  const y = new Date(b);
  x.setHours(0, 0, 0, 0);
  y.setHours(0, 0, 0, 0);
  return Math.round((y.getTime() - x.getTime()) / DAY);
}

export interface DatedValue {
  /** YYYY-MM-DD or ISO timestamp. */
  date: string;
  value: number;
}

function avgSince(series: DatedValue[], now: Date, days: number): number | null {
  const inWindow = series.filter((p) => {
    const age = daysBetween(new Date(p.date.length === 10 ? `${p.date}T12:00:00` : p.date), now);
    return age >= 0 && age < days;
  });
  if (!inWindow.length) return null;
  return inWindow.reduce((s, p) => s + p.value, 0) / inWindow.length;
}

/**
 * Drift index = average autonomy over the last 4 weeks minus the last 12 weeks.
 * Negative = you lean on AI more lately than you usually do. Needs both windows → else 0.
 */
export function driftIndex(autonomy: DatedValue[], now: Date): number {
  const short = avgSince(autonomy, now, SCORING.drift.shortWindowDays);
  const long = avgSince(autonomy, now, SCORING.drift.longWindowDays);
  if (short === null || long === null) return 0;
  return Math.round(short - long);
}

/**
 * Streak: consecutive days with at least one rep, ending today (or yesterday, so the streak
 * isn't "broken" before you've had a chance to train today).
 */
export function streak(activeDays: string[], now: Date): number {
  const set = new Set(activeDays);
  const cursor = new Date(now);
  if (!set.has(localDay(cursor))) cursor.setDate(cursor.getDate() - 1);
  let n = 0;
  while (set.has(localDay(cursor))) {
    n++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return n;
}

/**
 * Habit strength 0–100: walk the last 60 days; each day h += rate·(active − h).
 * One missed day costs ~10% instead of resetting to zero like a streak does.
 */
export function habitStrength(activeDays: string[], now: Date): number {
  const set = new Set(activeDays);
  const { rate, windowDays } = SCORING.habit;
  let h = 0;
  for (let i = windowDays - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    h += rate * ((set.has(localDay(d)) ? 1 : 0) - h);
  }
  return Math.round(h * 100);
}
