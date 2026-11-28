import { SCORING } from "./config";

/**
 * Calibration hit, exactly as specified:
 *   confident (≥ 70) and the final was strong, OR unsure (≤ 40) and it wasn't.
 * The middle band (41–69) is never a hit: there's no claim to be right about. Brier covers it.
 */
export function calibrationHit(confidence: number, strong: boolean): boolean {
  const { confidentAt, unsureAt } = SCORING.calibration;
  return (confidence >= confidentAt && strong) || (confidence <= unsureAt && !strong);
}

export interface Forecast {
  /** First-thought confidence, 0–100. */
  confidence: number;
  /** Did the final turn out strong. */
  strong: boolean;
}

/** Brier score: mean of (p − outcome)² with p = confidence/100. 0 = perfect, 1 = worst. Null if no data. */
export function brierScore(forecasts: Forecast[]): number | null {
  if (forecasts.length === 0) return null;
  const sum = forecasts.reduce((s, f) => s + (f.confidence / 100 - (f.strong ? 1 : 0)) ** 2, 0);
  return sum / forecasts.length;
}

/**
 * Brier → 0–100: 100 = perfect, 0 = no better than always saying 50% (Brier 0.25) or worse.
 *   score = 100 × (1 − brier / 0.25), clamped to [0, 100].
 */
export function calibrationScore(brier: number): number {
  const s = 100 * (1 - brier / SCORING.calibration.noSkillBrier);
  return Math.round(Math.max(0, Math.min(100, s)));
}

/** One rep's contribution to the calibration dimension (its own Brier, scaled the same way). */
export function repCalibrationScore(f: Forecast): number {
  return calibrationScore((f.confidence / 100 - (f.strong ? 1 : 0)) ** 2);
}

export interface CurveBucket {
  label: string;
  /** Mean confidence in the bucket (0–100). */
  avgConfidence: number;
  /** % of reps in the bucket whose final was strong. */
  hitRate: number;
  count: number;
}

/** Calibration curve: confidence buckets vs how often the final was actually strong. Empty buckets omitted. */
export function calibrationCurve(forecasts: Forecast[]): CurveBucket[] {
  const edges = SCORING.calibration.curveEdges;
  const out: CurveBucket[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const lo = edges[i];
    const hi = edges[i + 1];
    const inBucket = forecasts.filter((f) => f.confidence >= lo && f.confidence < hi);
    if (!inBucket.length) continue;
    out.push({
      label: `${lo}–${Math.min(hi, 100)}%`,
      avgConfidence: Math.round(inBucket.reduce((s, f) => s + f.confidence, 0) / inBucket.length),
      hitRate: Math.round((100 * inBucket.filter((f) => f.strong).length) / inBucket.length),
      count: inBucket.length,
    });
  }
  return out;
}

/** Human line for the compare screen. */
export function calibrationLine(confidence: number, strong: boolean): string {
  const hit = calibrationHit(confidence, strong);
  if (confidence >= SCORING.calibration.confidentAt) {
    return strong
      ? `You were ${confidence}% sure and you were right. Well calibrated.`
      : `You were ${confidence}% sure, but the final wasn't there yet. Worth a second look next time.`;
  }
  if (confidence <= SCORING.calibration.unsureAt) {
    return strong
      ? `You were only ${confidence}% sure, and it turned out strong. Trust yourself a bit more.`
      : `You were ${confidence}% sure and you called it: it needed more work. Good read.`;
  }
  return hit
    ? `You were ${confidence}% sure.`
    : `You were ${confidence}% sure: ${strong ? "it came out strong" : "it still needs work"}. Try committing to a side next time.`;
}
