import { z } from "zod";

import {
  HintRungSchema,
  MuscleSchema,
  ScaffoldingLevelSchema,
  SparRoleSchema,
  TaskModeSchema,
  TaskOverrideSchema,
  TaskStatusSchema,
  TaskTypeSchema,
} from "./enums";
import { GuardReportSchema, SparPayloadSchema } from "./spar";

/**
 * Row schemas: one per table in supabase/migrations, column for column.
 * These zod schemas are the source of truth; TS types are inferred from them.
 * Repos parse every row they return, and the same schemas will validate LLM JSON output.
 */

const Id = z.uuid();
/** timestamptz, as returned by PostgREST (e.g. 2026-11-27T10:00:00.123456+00:00). */
const Timestamp = z.iso.datetime({ offset: true });
/** Postgres `date` (YYYY-MM-DD). */
const DateOnly = z.iso.date();
const Score100 = z.int().min(0).max(100);
const Score5 = z.int().min(1).max(5);

// ── users ──
export const UserSchema = z.object({
  id: Id,
  name: z.string().min(1).max(80),
  scaffolding_level: ScaffoldingLevelSchema,
  /** Privacy: when false (default for real users), draft text is scrubbed once a rep is done. */
  keep_full_text: z.boolean(),
  created_at: Timestamp,
});

// ── tasks ──
export const TaskSchema = z.object({
  id: Id,
  user_id: Id,
  raw_ask: z.string().min(1),
  type: TaskTypeSchema,
  /** null for mechanical tasks. */
  muscle: MuscleSchema.nullable(),
  mode: TaskModeSchema,
  status: TaskStatusSchema,
  /** Task-shaped ask for the First thought screen. Null for mechanical tasks. */
  first_thought_prompt: z.string().nullable(),
  /** Set when the user overrode the classifier. */
  override: TaskOverrideSchema.nullable(),
  created_at: Timestamp,
});

// ── attempts ──
export const AttemptSchema = z.object({
  id: Id,
  task_id: Id,
  text: z.string(),
  confidence: Score100,
  /** 0–3 from the depth judge; null until judged. */
  depth_score: z.int().min(0).max(3).nullable(),
  seconds_spent: z.int().min(0),
  created_at: Timestamp,
});

// ── spar_turns ──
export const SparTurnSchema = z.object({
  id: Id,
  task_id: Id,
  role: SparRoleSchema,
  content: z.string(),
  /** Set on AI turns that answered a hint-ladder request (any mode). */
  hint_rung: HintRungSchema.nullable(),
  /** Structured parts of an AI turn (quotes, scores, idea cards). */
  payload: SparPayloadSchema.nullable(),
  /** Guardrail report for AI turns. */
  guard: GuardReportSchema.nullable(),
  created_at: Timestamp,
});

// ── comparisons ──
export const ComparisonSchema = z.object({
  id: Id,
  task_id: Id,
  only_you: z.array(z.string()),
  both: z.array(z.string()),
  only_ai: z.array(z.string()),
  originality: Score100,
  ownership: Score100,
  calibration_hit: z.boolean(),
  final_text: z.string().nullable(),
  takeaway: z.string().nullable(),
  /** Blind AI baseline points (made from the ask alone). */
  baseline_points: z.array(z.string()),
  /** Final judge: 0–3, and strong = score >= 2 (or correct, for problems with an answer). */
  final_score: z.int().min(0).max(3).nullable(),
  final_strong: z.boolean().nullable(),
  /** Verification: did the user push back on / question the AI during spar. */
  pushed_back: z.boolean().nullable(),
  created_at: Timestamp,
});

// ── unplugged_reps ──
export const UnpluggedRepSchema = z.object({
  id: Id,
  user_id: Id,
  /** Monday of the ISO week. */
  week: DateOnly,
  prompt_id: z.string().min(1),
  answer: z.string(),
  clarity: Score5.nullable(),
  depth: Score5.nullable(),
  independence: Score5.nullable(),
  feedback: z.string().nullable(),
  created_at: Timestamp,
});

// ── profile_snapshots ──
export const ProfileSnapshotSchema = z.object({
  id: Id,
  user_id: Id,
  date: DateOnly,
  autonomy: Score100,
  depth: Score100,
  originality: Score100,
  verification: Score100,
  calibration: Score100,
  retention: Score100,
  /** Higher = drifting towards AI-first. */
  /** 4-week minus 12-week average autonomy. Negative = drifting towards AI-first. */
  drift: z.int().min(-100).max(100),
});

// ── recall_cards ──
/** Mirrors the FSRS card shape (ts-fsrs compatible field names, snake_cased). */
export const FsrsStateSchema = z.object({
  due: Timestamp,
  stability: z.number().min(0),
  difficulty: z.number().min(0).max(10),
  elapsed_days: z.number().min(0),
  scheduled_days: z.number().min(0),
  learning_steps: z.int().min(0).default(0),
  reps: z.int().min(0),
  lapses: z.int().min(0),
  state: z.enum(["new", "learning", "review", "relearning"]),
  last_review: Timestamp.nullable(),
});

export const RecallCardSchema = z.object({
  id: Id,
  user_id: Id,
  task_id: Id.nullable(),
  front: z.string().min(1),
  back: z.string().min(1),
  fsrs_state: FsrsStateSchema,
  created_at: Timestamp,
});

// ── Inferred row types ──
export type User = z.infer<typeof UserSchema>;
export type Task = z.infer<typeof TaskSchema>;
export type Attempt = z.infer<typeof AttemptSchema>;
export type SparTurn = z.infer<typeof SparTurnSchema>;
export type Comparison = z.infer<typeof ComparisonSchema>;
export type UnpluggedRep = z.infer<typeof UnpluggedRepSchema>;
export type ProfileSnapshot = z.infer<typeof ProfileSnapshotSchema>;
export type FsrsState = z.infer<typeof FsrsStateSchema>;
export type RecallCard = z.infer<typeof RecallCardSchema>;

// ── Insert schemas: what callers pass in. The repo adds id, created_at and user_id. ──
const generated = { id: true, created_at: true } as const;
const generatedOwned = { ...generated, user_id: true } as const;

export const NewTaskSchema = TaskSchema.omit(generatedOwned);
export const NewAttemptSchema = AttemptSchema.omit(generated);
export const NewSparTurnSchema = SparTurnSchema.omit(generated);
export const NewComparisonSchema = ComparisonSchema.omit(generated);
export const NewUnpluggedRepSchema = UnpluggedRepSchema.omit(generatedOwned);
export const NewProfileSnapshotSchema = ProfileSnapshotSchema.omit({ id: true, user_id: true });
export const NewRecallCardSchema = RecallCardSchema.omit(generatedOwned);

export type NewTask = z.infer<typeof NewTaskSchema>;
export type NewAttempt = z.infer<typeof NewAttemptSchema>;
export type NewSparTurn = z.infer<typeof NewSparTurnSchema>;
export type NewComparison = z.infer<typeof NewComparisonSchema>;
export type NewUnpluggedRep = z.infer<typeof NewUnpluggedRepSchema>;
export type NewProfileSnapshot = z.infer<typeof NewProfileSnapshotSchema>;
export type NewRecallCard = z.infer<typeof NewRecallCardSchema>;

export type UserPatch = Partial<Pick<User, "name" | "scaffolding_level" | "keep_full_text">>;
export type TaskPatch = Partial<
  Pick<Task, "type" | "muscle" | "mode" | "status" | "first_thought_prompt" | "override">
>;
export type AttemptPatch = Partial<
  Pick<Attempt, "text" | "confidence" | "depth_score" | "seconds_spent">
>;

// ── Whole dataset (used by the demo repo + seed) ──
export const TABLES = [
  "users",
  "tasks",
  "attempts",
  "spar_turns",
  "comparisons",
  "unplugged_reps",
  "profile_snapshots",
  "recall_cards",
] as const;
export type TableName = (typeof TABLES)[number];

export const DatasetSchema = z.object({
  users: z.array(UserSchema),
  tasks: z.array(TaskSchema),
  attempts: z.array(AttemptSchema),
  spar_turns: z.array(SparTurnSchema),
  comparisons: z.array(ComparisonSchema),
  unplugged_reps: z.array(UnpluggedRepSchema),
  profile_snapshots: z.array(ProfileSnapshotSchema),
  recall_cards: z.array(RecallCardSchema),
});
export type Dataset = z.infer<typeof DatasetSchema>;
