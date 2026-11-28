import { describe, expect, it } from "vitest";

import { pushedBackHeuristic } from "@/lib/ai/heuristics/verification";
import { isDue, newCardState, reviewCard } from "@/lib/recall/fsrs";
import {
  applyRep,
  brierScore,
  calibrationCurve,
  calibrationHit,
  calibrationLine,
  calibrationScore,
  daysBetween,
  depthScore,
  driftIndex,
  ema,
  habitStrength,
  independence,
  localDay,
  overall,
  type Profile,
  repCalibrationScore,
  repScores,
  retentionScore,
  retrievability,
  scaffoldingFor,
  SCORING,
  streak,
  weekStart,
} from "@/lib/scoring";
import type { FsrsState } from "@/types";

const flat = (v: number): Profile => ({
  autonomy: v,
  depth: v,
  originality: v,
  verification: v,
  calibration: v,
  retention: v,
});
const day = (now: Date, ago: number) => {
  const d = new Date(now);
  d.setDate(d.getDate() - ago);
  return localDay(d);
};
const NOW = new Date("2026-11-28T15:00:00");

// ── EMA + profile ──
describe("ema", () => {
  it("starts at the first observation", () => expect(ema(null, 80)).toBe(80));
  it("moves alpha of the way", () => expect(ema(50, 100, 0.2)).toBeCloseTo(60));
  it("uses the configured alpha by default", () => {
    expect(SCORING.emaAlpha).toBe(0.2);
    expect(ema(0, 100)).toBeCloseTo(20);
  });
});

describe("applyRep", () => {
  it("only moves dimensions the rep observed", () => {
    const p = applyRep(flat(50), { autonomy: 100 });
    expect(p.autonomy).toBe(60);
    expect(p.depth).toBe(50);
  });
  it("starts a new profile from the first observations, 50 for the rest", () => {
    const p = applyRep(null, { autonomy: 0, depth: 100 });
    expect(p).toMatchObject({ autonomy: 0, depth: 100, originality: 50 });
  });
  it("clamps out-of-range inputs", () => {
    expect(applyRep(flat(50), { originality: 250 }).originality).toBe(60);
    expect(applyRep(flat(50), { originality: -50 }).originality).toBe(40);
  });
  it("one bad rep can't crater a strong profile", () => {
    expect(applyRep(flat(80), { autonomy: 0 }).autonomy).toBe(64);
  });
});

describe("independence", () => {
  it("is 100 with no hints", () => expect(independence([])).toBe(100));
  it("subtracts each rung's cost", () => {
    expect(independence(["nudge"])).toBe(95);
    expect(independence(["nudge", "hint"])).toBe(80);
    expect(independence([null, "nudge", null, "hint", "worked"])).toBe(50);
  });
  it("hits exactly 0 after the full ladder and never goes negative", () => {
    expect(independence(["nudge", "hint", "worked", "reveal"])).toBe(0);
    expect(independence(["reveal", "reveal", "reveal"])).toBe(0);
  });
  it("is 0 for a skipped rep regardless of rungs", () => expect(independence([], true)).toBe(0));
});

describe("depthScore", () => {
  it("scales 0–3 to 0–100", () => {
    expect(depthScore(0)).toBe(0);
    expect(depthScore(1)).toBe(33);
    expect(depthScore(2)).toBe(67);
    expect(depthScore(3)).toBe(100);
  });
});

describe("scaffoldingFor", () => {
  it("maps the average to a level at the documented boundaries", () => {
    expect(scaffoldingFor(flat(39.9))).toBe("full");
    expect(scaffoldingFor(flat(40))).toBe("guided");
    expect(scaffoldingFor(flat(59.9))).toBe("guided");
    expect(scaffoldingFor(flat(60))).toBe("hints");
    expect(scaffoldingFor(flat(75))).toBe("hints");
    expect(scaffoldingFor(flat(75.1))).toBe("challenge");
  });
  it("averages all six dimensions", () => {
    const p = { ...flat(60), autonomy: 0 }; // avg 50
    expect(overall(p)).toBe(50);
    expect(scaffoldingFor(p)).toBe("guided");
  });
});

// ── Calibration ──
describe("calibrationHit", () => {
  it("confident and right / unsure and wrong are hits", () => {
    expect(calibrationHit(70, true)).toBe(true);
    expect(calibrationHit(100, true)).toBe(true);
    expect(calibrationHit(40, false)).toBe(true);
    expect(calibrationHit(0, false)).toBe(true);
  });
  it("confident and wrong / unsure and right are misses", () => {
    expect(calibrationHit(85, false)).toBe(false);
    expect(calibrationHit(30, true)).toBe(false);
  });
  it("the middle band is never a hit", () => {
    expect(calibrationHit(50, true)).toBe(false);
    expect(calibrationHit(69, false)).toBe(false);
    expect(calibrationHit(41, false)).toBe(false);
  });
});

describe("brierScore / calibrationScore", () => {
  it("is null with no data", () => expect(brierScore([])).toBeNull());
  it("is 0 for perfect forecasts and 1 for perfectly wrong ones", () => {
    expect(
      brierScore([
        { confidence: 100, strong: true },
        { confidence: 0, strong: false },
      ]),
    ).toBe(0);
    expect(brierScore([{ confidence: 100, strong: false }])).toBe(1);
  });
  it("averages squared errors", () => {
    // (0.8-1)^2 = 0.04, (0.6-0)^2 = 0.36 → 0.2
    expect(
      brierScore([
        { confidence: 80, strong: true },
        { confidence: 60, strong: false },
      ]),
    ).toBeCloseTo(0.2);
  });
  it("scales to 0–100 against always-50%", () => {
    expect(calibrationScore(0)).toBe(100);
    expect(calibrationScore(0.25)).toBe(0);
    expect(calibrationScore(0.125)).toBe(50);
    expect(calibrationScore(0.9)).toBe(0);
  });
  it("rep score uses the same scale", () => {
    expect(repCalibrationScore({ confidence: 50, strong: true })).toBe(0);
    expect(repCalibrationScore({ confidence: 90, strong: true })).toBe(96);
    expect(repCalibrationScore({ confidence: 90, strong: false })).toBe(0);
  });
});

describe("calibrationCurve", () => {
  it("buckets by confidence and skips empty buckets", () => {
    const curve = calibrationCurve([
      { confidence: 85, strong: true },
      { confidence: 95, strong: false },
      { confidence: 30, strong: false },
    ]);
    expect(curve).toEqual([
      { label: "20–40%", avgConfidence: 30, hitRate: 0, count: 1 },
      { label: "80–100%", avgConfidence: 90, hitRate: 50, count: 2 },
    ]);
  });
  it("puts 100% in the top bucket", () => {
    expect(calibrationCurve([{ confidence: 100, strong: true }])[0].label).toBe("80–100%");
  });
});

describe("calibrationLine", () => {
  it("says right/wrong in plain words", () => {
    expect(calibrationLine(80, true)).toContain("80% sure and you were right");
    expect(calibrationLine(80, false)).toContain("wasn't there yet");
    expect(calibrationLine(20, true)).toContain("Trust yourself");
  });
});

// ── Time: drift, streak, habit ──
describe("weekStart / daysBetween", () => {
  it("weeks start on Monday", () => {
    expect(localDay(weekStart(new Date("2026-11-28T10:00:00")))).toBe("2026-11-23"); // Saturday → Monday
    expect(localDay(weekStart(new Date("2026-11-23T00:30:00")))).toBe("2026-11-23");
    expect(localDay(weekStart(new Date("2026-11-29T23:00:00")))).toBe("2026-11-23"); // Sunday
  });
  it("counts whole local days", () => {
    expect(daysBetween(new Date("2026-11-27T23:59:00"), new Date("2026-11-28T00:01:00"))).toBe(1);
  });
});

describe("driftIndex", () => {
  it("is 4-week average minus 12-week average", () => {
    const series = [
      { date: day(NOW, 80), value: 80 },
      { date: day(NOW, 60), value: 80 },
      { date: day(NOW, 10), value: 40 },
      { date: day(NOW, 0), value: 60 },
    ];
    // short = (40+60)/2 = 50, long = (80+80+40+60)/4 = 65 → -15
    expect(driftIndex(series, NOW)).toBe(-15);
  });
  it("is positive when you're more independent lately", () => {
    expect(
      driftIndex(
        [
          { date: day(NOW, 70), value: 40 },
          { date: day(NOW, 1), value: 80 },
        ],
        NOW,
      ),
    ).toBe(20);
  });
  it("is 0 with only recent data (both windows equal) or none", () => {
    expect(driftIndex([{ date: day(NOW, 3), value: 70 }], NOW)).toBe(0);
    expect(driftIndex([], NOW)).toBe(0);
  });
  it("ignores points older than 12 weeks", () => {
    expect(
      driftIndex(
        [
          { date: day(NOW, 200), value: 0 },
          { date: day(NOW, 1), value: 50 },
        ],
        NOW,
      ),
    ).toBe(0);
  });
});

describe("streak", () => {
  it("counts consecutive days ending today", () => {
    expect(streak([day(NOW, 0), day(NOW, 1), day(NOW, 2), day(NOW, 4)], NOW)).toBe(3);
  });
  it("doesn't break before you've trained today", () => {
    expect(streak([day(NOW, 1), day(NOW, 2)], NOW)).toBe(2);
  });
  it("is 0 after two empty days", () => expect(streak([day(NOW, 2)], NOW)).toBe(0));
});

describe("habitStrength", () => {
  const every = (n: number) => Array.from({ length: n }, (_, i) => day(NOW, i));
  it("is 0 with no activity and near 100 when every day is active", () => {
    expect(habitStrength([], NOW)).toBe(0);
    expect(habitStrength(every(60), NOW)).toBeGreaterThanOrEqual(99);
  });
  it("one missed day dents it ~10% instead of resetting", () => {
    const allButToday = every(60).slice(1);
    const h = habitStrength(allButToday, NOW);
    expect(h).toBeGreaterThanOrEqual(88);
    expect(h).toBeLessThan(91);
  });
});

// ── Retention ──
const card = (over: Partial<FsrsState>): FsrsState => ({
  due: NOW.toISOString(),
  stability: 10,
  difficulty: 5,
  elapsed_days: 0,
  scheduled_days: 10,
  learning_steps: 0,
  reps: 3,
  lapses: 0,
  state: "review",
  last_review: NOW.toISOString(),
  ...over,
});

describe("retrievability / retentionScore", () => {
  it("is 1 right after a review", () => expect(retrievability(card({}), NOW)).toBeCloseTo(1));
  it("is 90% when elapsed time equals stability (FSRS definition)", () => {
    const tenDaysAgo = new Date(NOW.getTime() - 10 * 86_400_000).toISOString();
    expect(retrievability(card({ last_review: tenDaysAgo }), NOW)).toBeCloseTo(0.9, 2);
  });
  it("is null for never-reviewed cards", () => {
    expect(retrievability(card({ last_review: null }), NOW)).toBeNull();
    expect(retentionScore([card({ last_review: null })], NOW)).toBeNull();
  });
  it("averages across cards", () => {
    const tenDaysAgo = new Date(NOW.getTime() - 10 * 86_400_000).toISOString();
    expect(retentionScore([card({}), card({ last_review: tenDaysAgo })], NOW)).toBe(95);
  });
});

describe("fsrs adapter", () => {
  it("new cards are due now; good pushes them out, again keeps them close", () => {
    const fresh = newCardState(NOW);
    expect(isDue(fresh, NOW)).toBe(true);
    const good = reviewCard(fresh, "good", NOW);
    const again = reviewCard(fresh, "again", NOW);
    expect(Date.parse(good.due)).toBeGreaterThan(Date.parse(again.due));
    expect(good.reps).toBe(1);
    expect(good.last_review).toBe(NOW.toISOString());
  });
  it("lapses increase when a review card is forgotten", () => {
    let s = newCardState(NOW);
    for (let i = 0; i < 4; i++) s = reviewCard(s, "easy", new Date(Date.parse(s.due) + 1000));
    const forgot = reviewCard(s, "again", new Date(Date.parse(s.due) + 1000));
    expect(forgot.lapses).toBe(s.lapses + 1);
  });
});

// ── Per-rep scores ──
describe("repScores", () => {
  const base = {
    skipped: false,
    rungs: [] as Array<"nudge" | null>,
    firstDepth: 3,
    confidence: 80,
    originality: 70,
    finalStrong: true,
    pushedBack: true,
    retention: 60,
  };
  it("maps every fact to its dimension", () => {
    expect(repScores(base)).toEqual({
      autonomy: 100,
      depth: 100,
      originality: 70,
      verification: 100,
      calibration: 84,
      retention: 60,
    });
  });
  it("a skipped rep only reports autonomy 0", () => {
    expect(repScores({ ...base, skipped: true })).toEqual({ autonomy: 0 });
  });
  it("omits dimensions with no evidence", () => {
    const s = repScores({
      ...base,
      firstDepth: null,
      pushedBack: null,
      finalStrong: null,
      retention: null,
    });
    expect(Object.keys(s).sort()).toEqual(["autonomy", "originality"]);
  });
  it("no pushback = verification 0", () => {
    expect(repScores({ ...base, pushedBack: false }).verification).toBe(0);
  });
});

describe("pushedBackHeuristic", () => {
  it("spots questions and disagreement", () => {
    expect(pushedBackHeuristic(["is the 30% really mine though?"])).toBe(true);
    expect(pushedBackHeuristic(["but that only works if the disease is common"])).toBe(true);
  });
  it("plain answers don't count", () => {
    expect(pushedBackHeuristic(["they audited 10-15% of calls", "ok"])).toBe(false);
    expect(pushedBackHeuristic([])).toBe(false);
  });
});

describe("unplugged prompt bank", async () => {
  const { UNPLUGGED_PROMPTS, promptForWeek, promptById } =
    await import("@/lib/config/unplugged-prompts");
  it("has ~20 unique prompts covering all six muscles, incl. the seeded ones", () => {
    expect(UNPLUGGED_PROMPTS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(UNPLUGGED_PROMPTS.map((p) => p.id)).size).toBe(UNPLUGGED_PROMPTS.length);
    expect(new Set(UNPLUGGED_PROMPTS.map((p) => p.muscle)).size).toBe(6);
    for (const id of ["up-mess-food-waste", "up-vaccine-efficacy", "up-placement-offer-cap"]) {
      expect(promptById(id)).toBeDefined();
    }
  });
  it("is stable within a week and rotates the next week", () => {
    const mon = new Date("2026-11-23T08:00:00");
    const sun = new Date("2026-11-29T22:00:00");
    const nextMon = new Date("2026-11-30T08:00:00");
    expect(promptForWeek(mon).id).toBe(promptForWeek(sun).id);
    expect(promptForWeek(nextMon).id).not.toBe(promptForWeek(mon).id);
  });
});

describe("unplugged mock judge", async () => {
  const { heuristicUnplugged } = await import("@/lib/ai/agents/unplugged-judge");
  it("scores a near-empty answer 1s", () => {
    expect(heuristicUnplugged("x", "idk")).toMatchObject({ clarity: 1, depth: 1, independence: 1 });
  });
  it("keeps every score in 1–5", () => {
    const r = heuristicUnplugged(
      "estimate chai stalls",
      "I'd say 2 crore people, half drink chai, 2 cups each, so about 2 crore cups. If a stall sells 400 a day that's 50,000 stalls, because most chai is bought outside.",
    );
    for (const v of [r.clarity, r.depth, r.independence]) {
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(5);
    }
  });
});
