/**
 * Every tunable number in the scoring engine. docs/scoring.md explains each one.
 * Change values here, never inline.
 */
export const SCORING = {
  /** Profile dimensions move by EMA: new = alpha·rep + (1 − alpha)·old. */
  emaAlpha: 0.2,

  /** Today's gym: reps per muscle per week. */
  weeklyTargetPerMuscle: 5,

  originality: {
    /**
     * A user point "matches" the blind AI baseline when its best cosine similarity is at or
     * above this. Real embeddings and the local hashed fallback live on different scales.
     */
    similarityThreshold: { embeddings: 0.8, local: 0.35 },
  },

  ownership: {
    /** Word n-gram size used to detect text copied from AI replies. */
    ngram: 4,
  },

  calibration: {
    /** Confident = first-thought confidence at or above this. */
    confidentAt: 70,
    /** Unsure = at or below this. */
    unsureAt: 40,
    /** Brier score of always saying 50%: the "no skill" line the 0–100 score is scaled against. */
    noSkillBrier: 0.25,
    /** Confidence bucket edges for the calibration curve. */
    curveEdges: [0, 20, 40, 60, 80, 101],
  },

  drift: {
    shortWindowDays: 28,
    longWindowDays: 84,
  },

  /** Average of the six dimensions → scaffolding level. */
  scaffolding: {
    fullBelow: 40, // < 40 → full
    guidedBelow: 60, // 40–59.99 → guided
    hintsUpTo: 75, // 60–75 → hints, > 75 → challenge
  },

  /** Habit strength: each day moves it `rate` of the way toward 1 (active) or 0 (missed). */
  habit: { rate: 0.1, windowDays: 60 },

  /** FSRS forgetting curve R = (1 + factor·t/S)^decay (FSRS-4.5/5 defaults). */
  retention: { decay: -0.5, factor: 19 / 81 },

  /** Independence cost of each hint rung. Starts at 100 per task. */
  hintCosts: { nudge: 5, hint: 15, worked: 30, reveal: 50 },
} as const;
