import type { Attempt, Comparison, Muscle, Task } from "@/types";
import { DB_ENUMS } from "@/types/enums";

import type { Forecast } from "./calibration";
import { SCORING } from "./config";
import { localDay, weekStart } from "./time";

const MUSCLES = DB_ENUMS.muscle as readonly Muscle[];

/** A rep = a thinking task with a real first attempt that wasn't skipped. */
export function isRep(task: Task, attemptTaskIds: Set<string>): boolean {
  return task.type === "thinking" && task.status !== "skipped" && attemptTaskIds.has(task.id);
}

export function repsOnly(tasks: Task[], attempts: Attempt[]): Task[] {
  const withAttempt = new Set(attempts.map((a) => a.task_id));
  return tasks.filter((t) => isRep(t, withAttempt));
}

/** Local days with at least one rep (for streak + habit strength). */
export function activeDays(tasks: Task[], attempts: Attempt[]): string[] {
  return [...new Set(repsOnly(tasks, attempts).map((t) => localDay(new Date(t.created_at))))];
}

/** Reps per muscle since Monday. */
export function weeklyCounts(
  tasks: Task[],
  attempts: Attempt[],
  now: Date,
): Record<Muscle, number> {
  const since = weekStart(now).getTime();
  const counts = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  for (const t of repsOnly(tasks, attempts)) {
    if (t.muscle && Date.parse(t.created_at) >= since) counts[t.muscle]++;
  }
  return counts;
}

/**
 * Weakest muscle today: the lowest share of its weekly target. Ties → the one trained least
 * recently overall, then the fixed muscle order, so the pick is stable.
 */
export function weakestMuscle(
  counts: Record<Muscle, number>,
  lastTrained: Partial<Record<Muscle, string>> = {},
  target: number = SCORING.weeklyTargetPerMuscle,
): Muscle {
  return [...MUSCLES].sort((a, b) => {
    const byShare = counts[a] / target - counts[b] / target;
    if (byShare !== 0) return byShare;
    return (lastTrained[a] ?? "").localeCompare(lastTrained[b] ?? "");
  })[0];
}

/** Most recent rep timestamp per muscle. */
export function lastTrainedByMuscle(
  tasks: Task[],
  attempts: Attempt[],
): Partial<Record<Muscle, string>> {
  const out: Partial<Record<Muscle, string>> = {};
  for (const t of repsOnly(tasks, attempts)) {
    if (t.muscle && (!out[t.muscle] || t.created_at > out[t.muscle]!)) out[t.muscle] = t.created_at;
  }
  return out;
}

/** (first-thought confidence, final strong) pairs for calibration. */
export function forecastsFrom(attempts: Attempt[], comparisons: Comparison[]): Forecast[] {
  const firstByTask = new Map<string, Attempt>();
  for (const a of [...attempts].sort((x, y) => x.created_at.localeCompare(y.created_at))) {
    if (!firstByTask.has(a.task_id)) firstByTask.set(a.task_id, a);
  }
  return comparisons
    .filter((c) => c.final_strong !== null && firstByTask.has(c.task_id))
    .map((c) => ({
      confidence: firstByTask.get(c.task_id)!.confidence,
      strong: Boolean(c.final_strong),
    }));
}
