import { describe, expect, it } from "vitest";

import { buildSeedDataset } from "@/lib/db/seed";
import { activeDays, forecastsFrom, repsOnly, weakestMuscle, weeklyCounts } from "@/lib/scoring";
import type { Attempt, Muscle, Task } from "@/types";

const NOW = new Date("2026-11-28T15:00:00"); // Saturday
const task = (id: string, over: Partial<Task>): Task => ({
  id,
  user_id: "u",
  raw_ask: "x",
  type: "thinking",
  muscle: "writing",
  mode: "critic",
  status: "done",
  first_thought_prompt: null,
  override: null,
  created_at: "2026-11-27T10:00:00.000Z",
  ...over,
});
const attempt = (taskId: string): Attempt => ({
  id: `a-${taskId}`,
  task_id: taskId,
  text: "t",
  confidence: 50,
  depth_score: 2,
  seconds_spent: 1,
  created_at: "2026-11-27T10:05:00.000Z",
});

describe("what counts as a rep", () => {
  const tasks = [
    task("1", {}),
    task("2", { status: "skipped" }),
    task("3", { type: "mechanical", muscle: null, mode: "pass_through" }),
    task("4", {}), // no attempt
  ];
  const attempts = [attempt("1"), attempt("2"), attempt("3")];
  it("needs a thinking task, a first attempt, and no skip", () => {
    expect(repsOnly(tasks, attempts).map((t) => t.id)).toEqual(["1"]);
  });
  it("active days come only from reps", () => {
    expect(activeDays(tasks, attempts)).toHaveLength(1);
  });
});

describe("weeklyCounts", () => {
  it("counts reps since Monday per muscle", () => {
    const tasks = [
      task("1", { created_at: "2026-11-23T09:00:00" }), // Monday
      task("2", { created_at: "2026-11-22T22:00:00" }), // previous Sunday
      task("3", { muscle: "judgment", created_at: "2026-11-28T09:00:00" }),
    ];
    const c = weeklyCounts(
      tasks,
      tasks.map((t) => attempt(t.id)),
      NOW,
    );
    expect(c.writing).toBe(1);
    expect(c.judgment).toBe(1);
    expect(c.ideation).toBe(0);
  });
});

describe("weakestMuscle", () => {
  const zero = {
    writing: 0,
    ideation: 0,
    understanding: 0,
    problem_solving: 0,
    communication: 0,
    judgment: 0,
  };
  it("picks the lowest share of target", () => {
    expect(
      weakestMuscle({
        ...zero,
        writing: 3,
        ideation: 2,
        understanding: 2,
        problem_solving: 1,
        communication: 2,
        judgment: 2,
      }),
    ).toBe("problem_solving");
  });
  it("breaks ties by least recently trained", () => {
    const last: Partial<Record<Muscle, string>> = {
      writing: "2026-11-27",
      ideation: "2026-11-20",
      understanding: "2026-11-26",
      problem_solving: "2026-11-25",
      communication: "2026-11-24",
      judgment: "2026-11-23",
    };
    expect(weakestMuscle(zero, last)).toBe("ideation");
  });
});

describe("forecastsFrom", () => {
  it("pairs the FIRST attempt's confidence with the judged final", () => {
    const a1 = { ...attempt("1"), confidence: 80, created_at: "2026-11-27T10:00:00Z" };
    const a2 = { ...attempt("1"), id: "a2", confidence: 20, created_at: "2026-11-27T11:00:00Z" };
    const f = forecastsFrom(
      [a2, a1],
      [
        { task_id: "1", final_strong: true } as never,
        { task_id: "9", final_strong: true } as never,
        { task_id: "1", final_strong: null } as never,
      ],
    );
    expect(f).toEqual([{ confidence: 80, strong: true }]);
  });
});

describe("seeded demo account", () => {
  const d = buildSeedDataset(NOW);
  it("has a lived-in week across most muscles", () => {
    const c = weeklyCounts(d.tasks, d.attempts, NOW);
    const trained = Object.values(c).filter((n) => n > 0).length;
    expect(trained).toBeGreaterThanOrEqual(4);
  });
  it("ends on a gentle negative drift and a computed scaffolding level", () => {
    expect(d.profile_snapshots.at(-1)!.drift).toBeLessThan(0);
    expect(d.profile_snapshots.at(-1)!.drift).toBeGreaterThan(-10);
    expect(d.users[0].scaffolding_level).toBe("hints");
  });
  it("has exactly two recall cards due today", () => {
    expect(
      d.recall_cards.filter((c) => Date.parse(c.fsrs_state.due) <= NOW.getTime()),
    ).toHaveLength(2);
  });
});
