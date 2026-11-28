import { describe, expect, it } from "vitest";

import { buildSeedDataset } from "@/lib/db/seed";
import { productMetrics } from "@/lib/scoring";
import type { Attempt, Task } from "@/types";

const NOW = new Date("2026-11-28T15:00:00");
const t = (id: string, status: Task["status"], type: Task["type"] = "thinking"): Task => ({
  id,
  user_id: "u",
  raw_ask: "x",
  type,
  muscle: type === "thinking" ? "writing" : null,
  mode: type === "thinking" ? "critic" : "pass_through",
  status,
  first_thought_prompt: null,
  override: null,
  created_at: "2026-11-27T10:00:00",
});
const a = (taskId: string, text = "my take"): Attempt => ({
  id: `a${taskId}`,
  task_id: taskId,
  text,
  confidence: 50,
  depth_score: null,
  seconds_spent: 3,
  created_at: "2026-11-27T10:01:00",
});

describe("productMetrics", () => {
  const tasks = [
    t("1", "done"),
    t("2", "skipped"),
    t("3", "first_thought"),
    t("4", "sparring"),
    t("5", "done", "mechanical"),
  ];
  const attempts = [a("1"), a("2"), a("4"), a("5")];
  const m = productMetrics(tasks, attempts, NOW);
  it("ignores mechanical tasks", () => expect(m.thinkingTasks).toBe(4));
  it("independence ratio = real attempts (not skipped) / thinking tasks", () =>
    expect(m.independenceRatio).toBe(50));
  it("hurry rate = skipped / thinking tasks", () => expect(m.hurryRate).toBe(25));
  it("gate drop-off = stuck at first thought / thinking tasks", () =>
    expect(m.gateDropOff).toBe(25));
  it("weekly counts land in the current week", () => {
    expect(m.weekly).toHaveLength(4);
    expect(m.weekly.at(-1)).toEqual({ week: "2026-11-23", reps: 2 });
  });
  it("handles no data", () => {
    const e = productMetrics([], [], NOW);
    expect([e.independenceRatio, e.hurryRate, e.gateDropOff]).toEqual([null, null, null]);
  });
  it("on the seed, the hurry week shows up as a real hurry rate", () => {
    const d = buildSeedDataset(NOW);
    const s = productMetrics(d.tasks, d.attempts, NOW);
    expect(s.hurryRate).toBeGreaterThan(10);
    expect(s.independenceRatio).toBeGreaterThan(70);
  });
});
