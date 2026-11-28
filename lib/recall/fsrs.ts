import { type Card, createEmptyCard, fsrs, type Grade, Rating, State } from "ts-fsrs";

import type { FsrsState } from "@/types";

/** One scheduler for the app (FSRS defaults, fuzz on so cards don't bunch up). */
const scheduler = fsrs({ enable_fuzz: true });

const STATE_NAMES = ["new", "learning", "review", "relearning"] as const;
const DAY = 86_400_000;

export type RecallRating = "again" | "hard" | "good" | "easy";
const GRADE: Record<RecallRating, Grade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

/** Our stored JSON → ts-fsrs Card. */
export function toCard(s: FsrsState): Card {
  return {
    due: new Date(s.due),
    stability: s.stability,
    difficulty: s.difficulty,
    scheduled_days: s.scheduled_days,
    learning_steps: s.learning_steps ?? 0,
    reps: s.reps,
    lapses: s.lapses,
    state: STATE_NAMES.indexOf(s.state) as State,
    last_review: s.last_review ? new Date(s.last_review) : undefined,
  };
}

/** ts-fsrs Card → our stored JSON. elapsed_days is kept for readability (ts-fsrs v6 dropped it). */
export function fromCard(c: Card, now: Date): FsrsState {
  const last = c.last_review ?? null;
  return {
    due: c.due.toISOString(),
    stability: c.stability,
    difficulty: c.difficulty,
    elapsed_days: last ? Math.max(0, Math.round((now.getTime() - last.getTime()) / DAY)) : 0,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: STATE_NAMES[c.state] ?? "new",
    last_review: last ? last.toISOString() : null,
  };
}

/** A fresh card, due now. */
export function newCardState(now = new Date()): FsrsState {
  return fromCard(createEmptyCard(now), now);
}

/** Schedule the next review after the user rates their recall. */
export function reviewCard(s: FsrsState, rating: RecallRating, now = new Date()): FsrsState {
  return fromCard(scheduler.next(toCard(s), now, GRADE[rating]).card, now);
}

/** What each button would schedule, for the "good · 3d" labels. */
export function previewIntervals(s: FsrsState, now = new Date()): Record<RecallRating, string> {
  const out = {} as Record<RecallRating, string>;
  for (const r of Object.keys(GRADE) as RecallRating[]) {
    const due = new Date(scheduler.next(toCard(s), now, GRADE[r]).card.due);
    const mins = Math.max(1, Math.round((due.getTime() - now.getTime()) / 60_000));
    out[r] =
      mins < 60
        ? `${mins}m`
        : mins < 1440
          ? `${Math.round(mins / 60)}h`
          : `${Math.round(mins / 1440)}d`;
  }
  return out;
}

export function isDue(s: FsrsState, now = new Date()): boolean {
  return Date.parse(s.due) <= now.getTime();
}
