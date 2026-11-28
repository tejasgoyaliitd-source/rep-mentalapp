/** Cosine similarity. Zero vectors → 0 (nothing to compare). */
export function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb);
}

export interface PointMatch {
  /** Best similarity to any AI point. */
  best: number;
  /** Index of that AI point, or -1 if there are none. */
  index: number;
}

/** For every user point, its closest AI point. */
export function bestMatches(userVecs: number[][], aiVecs: number[][]): PointMatch[] {
  return userVecs.map((u) => {
    let best = 0;
    let index = -1;
    aiVecs.forEach((a, i) => {
      const s = cosine(u, a);
      if (s > best) {
        best = s;
        index = i;
      }
    });
    return { best, index };
  });
}

/**
 * Originality: % of the user's points that the blind AI baseline did NOT come up with,
 * i.e. whose best similarity is below the threshold. No user points → 0.
 */
export function originalityPercent(matches: PointMatch[], threshold: number): number {
  if (matches.length === 0) return 0;
  const original = matches.filter((m) => m.best < threshold).length;
  return Math.round((100 * original) / matches.length);
}

/** Deterministic three-column split (used in mock mode and as the sorter's fallback). */
export function bucketPoints(
  userPoints: string[],
  aiPoints: string[],
  matches: PointMatch[],
  threshold: number,
): { only_you: string[]; both: string[]; only_ai: string[] } {
  const matchedAi = new Set<number>();
  const only_you: string[] = [];
  const both: string[] = [];
  userPoints.forEach((p, i) => {
    const m = matches[i];
    if (m && m.best >= threshold && m.index >= 0) {
      both.push(p);
      matchedAi.add(m.index);
    } else only_you.push(p);
  });
  const only_ai = aiPoints.filter((_, i) => !matchedAi.has(i));
  return { only_you, both, only_ai };
}
