# How Reps scores your thinking

Every number in Reps comes from a small, pure function in `lib/scoring/` with unit tests in `tests/unit/`. Every tunable value lives in `lib/scoring/config.ts`. This page explains each formula in plain English.

## Per rep (one task)

| Score               | Formula                                                                                                                                                       | In plain words                                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Independence**    | `100 − Σ rung costs` (nudge 5, hint 15, worked step 30, reveal 50), floored at 0. A skipped rep ("I'm in a hurry") is 0.                                      | How much you did without help. Taking every hint costs exactly 100.                                                              |
| **Depth**           | Depth judge 0–3 on your **first** thought, × 100/3 → 0 / 33 / 67 / 100.                                                                                       | How real your first attempt was: relevant, specific, committed. Not length.                                                      |
| **Originality**     | `% of your points whose best cosine similarity to the blind AI baseline < threshold` (0.80 with real embeddings, 0.35 with the local fallback).               | We ask an AI the same question **without** showing it your work. Originality is the share of your points it didn't come up with. |
| **Ownership**       | `100 × (4-word phrases in your final that do NOT appear in any AI text on this task) / (all 4-word phrases in your final)`. Texts under 4 words count as 100. | How much of your final is in your own words vs copied from the spar replies or the AI column.                                    |
| **Calibration hit** | `true` if confidence ≥ 70 and the final was judged strong, or confidence ≤ 40 and it wasn't. Confidence 41–69 is never a hit.                                 | Did your gut match reality?                                                                                                      |
| **Verification**    | 100 if a judge found you pushed back on / questioned the AI at least once during spar, else 0.                                                                | Did you check the AI, or just accept it?                                                                                         |

"Your points" are your latest take split deterministically: list items, else sentences, else clauses. That keeps originality reproducible: the same text always gives the same score.

The **final judge** scores your final take 0–3; strong = 2 or more. For problems with a right answer, a wrong final is at most 1.

## The profile (six dimensions, 0–100)

After each rep, every dimension the rep produced evidence for moves by an **exponential moving average**:

```
new = 0.2 × this rep + 0.8 × old        (alpha = 0.2, in config)
```

So one bad rep can't crater a strong profile (80 → 64 at worst), and the profile reflects roughly your last 5–10 reps. A dimension with no evidence on a rep stays where it was. A brand-new profile starts at your first observation of each dimension (50 for anything not seen yet).

| Dimension        | Fed by                                                                                                                                                                                               |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Autonomy**     | The rep's independence (skipped = 0). A skipped rep only touches autonomy.                                                                                                                           |
| **Depth**        | The rep's depth score.                                                                                                                                                                               |
| **Originality**  | The rep's originality.                                                                                                                                                                               |
| **Verification** | 100 / 0 from the pushback judge.                                                                                                                                                                     |
| **Calibration**  | Each rep's own Brier score `(confidence/100 − outcome)²`, scaled as `100 × (1 − brier / 0.25)` and clamped to 0–100. **0 means no better than always saying 50%.**                                   |
| **Retention**    | Average FSRS retrievability of your recall cards × 100, where `R = (1 + (19/81)·t/S)^−0.5` (t = days since last review, S = stability). It's the probability you'd recall each card today, averaged. |

We also keep a **running Brier score**: the mean of `(confidence/100 − outcome)²` over all your reps (0 is perfect, 0.25 is a coin flip).

**Calibration curve** (fitness page): your reps grouped by first-thought confidence (0–20%, 20–40%, … 80–100%), plotted against the share whose final was strong. On the diagonal = well calibrated.

## Drift index

```
drift = average autonomy over the last 4 weeks − average autonomy over the last 12 weeks
```

computed from the daily profile snapshots. Negative means you've leaned on AI more lately than you usually do. With less than 4 weeks of history, both windows are the same and drift is 0. When drift is negative, home shows a gentle nudge, never an alarm.

## Scaffolding level

The average of the six dimensions sets how much the spar AI gives you. It's re-checked after every rep, and the spar screen reads it on load.

| Average | Level     | What the AI does                                     |
| ------- | --------- | ---------------------------------------------------- |
| < 40    | full      | Explains what it's looking for, warmer, more support |
| 40–59   | guided    | Balanced (default)                                   |
| 60–75   | hints     | Shorter, mostly questions                            |
| > 75    | challenge | One hard question, no softening                      |

## Habit strength and streak

- **Streak**: consecutive days with at least one rep, ending today (or yesterday, so it isn't "broken" before you've had a chance to train today).
- **Habit strength** (0–100): start at 0 and walk the last 60 days; each day `h ← h + 0.1 × (active − h)`. A missed day costs about 10% instead of resetting to zero. Training every day converges to 100.

## Today's gym

A **rep** for a muscle = a thinking task with a real first attempt that wasn't skipped. The weekly target is 5 per muscle (config); weeks start on Monday.

## Unplugged rep

Judged by a separate rep judge that sees **only** the prompt and your answer: clarity, depth and independence, each 1–5. It's kept apart from the profile EMA on purpose, as an independent check on the in-app numbers.

## Privacy

For signed-in users, once a rep is done the draft text (attempts, spar messages, final) is cleared and only scores, the three columns and the takeaway are kept, unless "Keep full text" is turned on in settings. Demo data stays on your device.
