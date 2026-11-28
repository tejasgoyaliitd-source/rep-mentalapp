import type { FitnessDimension, HintRung, ScaffoldingLevel } from "@/types";

import { SCORING } from "./config";

export type Profile = Record<FitnessDimension, number>;

/** One rep's raw scores. Missing dimension = this rep says nothing about it (EMA skips it). */
export type RepScores = Partial<Profile>;

export const DIMENSIONS: FitnessDimension[] = [
  "autonomy",
  "depth",
  "originality",
  "verification",
  "calibration",
  "retention",
];

/** Exponential moving average step. No previous value → start at the observation. */
export function ema(prev: number | null, value: number, alpha: number = SCORING.emaAlpha): number {
  return prev === null ? value : alpha * value + (1 - alpha) * prev;
}

/**
 * Apply one rep to a profile: each dimension the rep observed moves by EMA; the rest stay.
 * A brand-new profile takes the first observation of each dimension as its starting value,
 * and 50 for dimensions never observed. Values are rounded to whole points.
 */
export function applyRep(prev: Profile | null, rep: RepScores, alpha = SCORING.emaAlpha): Profile {
  const out = {} as Profile;
  for (const d of DIMENSIONS) {
    const old = prev ? prev[d] : null;
    const v = rep[d];
    const next = v === undefined ? (old ?? 50) : ema(old, clamp(v), alpha);
    out[d] = Math.round(next);
  }
  return out;
}

const clamp = (n: number) => Math.max(0, Math.min(100, n));

/** Independence for one task: 100 minus every hint rung taken; a skipped rep is 0. */
export function independence(rungs: Array<HintRung | null>, skipped = false): number {
  if (skipped) return 0;
  const cost = rungs.reduce((s, r) => s + (r ? SCORING.hintCosts[r] : 0), 0);
  return Math.max(0, 100 - cost);
}

/** Depth judge 0–3 → 0–100. */
export function depthScore(judge: number): number {
  return Math.round(clamp((judge * 100) / 3));
}

/** Average of the six dimensions. */
export function overall(p: Profile): number {
  return DIMENSIONS.reduce((s, d) => s + p[d], 0) / DIMENSIONS.length;
}

/** avg < 40 full · 40–59 guided · 60–75 hints · > 75 challenge. Higher level = AI gives less. */
export function scaffoldingFor(p: Profile): ScaffoldingLevel {
  const avg = overall(p);
  const s = SCORING.scaffolding;
  if (avg < s.fullBelow) return "full";
  if (avg < s.guidedBelow) return "guided";
  if (avg <= s.hintsUpTo) return "hints";
  return "challenge";
}
