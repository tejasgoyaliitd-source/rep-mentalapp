import type { Attempt, Task } from "@/types";

import { localDay, weekStart } from "./time";

export interface ProductMetrics {
  /** Thought-first reps (thinking task + real first attempt, not skipped) per week, newest last. */
  weekly: Array<{ week: string; reps: number }>;
  thinkingTasks: number;
  /** thinking tasks with a real attempt (not skipped) / all thinking tasks. */
  independenceRatio: number | null;
  /** skipped ("I'm in a hurry") / all thinking tasks. */
  hurryRate: number | null;
  /** thinking tasks that never got past the first-thought gate (no unlock, no skip) / all thinking tasks. */
  gateDropOff: number | null;
}

const ratio = (n: number, d: number) => (d === 0 ? null : Math.round((100 * n) / d));

/** Key numbers for one user's data (RLS means a real deployment sees one user per browser). */
export function productMetrics(
  tasks: Task[],
  attempts: Attempt[],
  now: Date,
  weeks = 4,
): ProductMetrics {
  const thinking = tasks.filter((t) => t.type === "thinking");
  const withAttempt = new Set(
    attempts.filter((a) => a.text.trim() || a.depth_score !== null).map((a) => a.task_id),
  );
  const reps = thinking.filter((t) => t.status !== "skipped" && withAttempt.has(t.id));
  const skipped = thinking.filter((t) => t.status === "skipped");
  const stuck = thinking.filter((t) => t.status === "first_thought" || t.status === "abandoned");

  const weekly: ProductMetrics["weekly"] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = weekStart(now);
    start.setDate(start.getDate() - 7 * i);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    weekly.push({
      week: localDay(start),
      reps: reps.filter((t) => {
        const ts = Date.parse(t.created_at);
        return ts >= start.getTime() && ts < end.getTime();
      }).length,
    });
  }

  return {
    weekly,
    thinkingTasks: thinking.length,
    independenceRatio: ratio(reps.length, thinking.length),
    hurryRate: ratio(skipped.length, thinking.length),
    gateDropOff: ratio(stuck.length, thinking.length),
  };
}
