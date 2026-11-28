import type { HintRung } from "@/types";

import { repCalibrationScore } from "./calibration";
import { depthScore, independence, type RepScores } from "./profile";

export interface RepFacts {
  /** "I'm in a hurry": the rep was skipped. */
  skipped: boolean;
  /** Hint rungs taken during spar. */
  rungs: Array<HintRung | null>;
  /** Depth judge score (0–3) of the FIRST thought. */
  firstDepth: number | null;
  /** First-thought confidence 0–100. */
  confidence: number | null;
  /** From the compare step. */
  originality: number | null;
  finalStrong: boolean | null;
  pushedBack: boolean | null;
  /** Current retention score across the user's recall cards (0–100). */
  retention: number | null;
}

/**
 * One rep → raw 0–100 scores per dimension (before EMA).
 * A dimension is only included if this rep produced evidence for it. A skipped rep only
 * says something about autonomy (0) — it isn't held against depth, originality, etc.
 */
export function repScores(f: RepFacts): RepScores {
  const out: RepScores = { autonomy: independence(f.rungs, f.skipped) };
  if (f.skipped) return out;
  if (f.firstDepth !== null) out.depth = depthScore(f.firstDepth);
  if (f.originality !== null) out.originality = f.originality;
  if (f.pushedBack !== null) out.verification = f.pushedBack ? 100 : 0;
  if (f.confidence !== null && f.finalStrong !== null) {
    out.calibration = repCalibrationScore({ confidence: f.confidence, strong: f.finalStrong });
  }
  if (f.retention !== null) out.retention = f.retention;
  return out;
}
