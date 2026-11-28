import type { FsrsState } from "@/types";

import { SCORING } from "./config";

const DAY = 86_400_000;

/**
 * FSRS retrievability: the probability you'd recall a card right now.
 *   R = (1 + factor · t / S) ^ decay,  t = days since last review, S = stability (days).
 * Never reviewed / no stability → null (no evidence yet).
 */
export function retrievability(card: FsrsState, now: Date): number | null {
  if (!card.last_review || card.stability <= 0) return null;
  const t = Math.max(0, (now.getTime() - Date.parse(card.last_review)) / DAY);
  const { factor, decay } = SCORING.retention;
  return (1 + (factor * t) / card.stability) ** decay;
}

/** Retention dimension: average retrievability across reviewed cards × 100. Null if none. */
export function retentionScore(cards: FsrsState[], now: Date): number | null {
  const rs = cards.map((c) => retrievability(c, now)).filter((r): r is number => r !== null);
  if (!rs.length) return null;
  return Math.round((100 * rs.reduce((s, r) => s + r, 0)) / rs.length);
}
