import { z } from "zod";

/**
 * Every Postgres enum in supabase/migrations, mirrored as const tuples.
 * Keys are the Postgres type names. `pnpm check:schema` fails if these drift from the SQL.
 */
export const DB_ENUMS = {
  scaffolding_level: ["full", "guided", "hints", "challenge"],
  task_type: ["thinking", "mechanical"],
  muscle: ["writing", "ideation", "understanding", "problem_solving", "communication", "judgment"],
  task_mode: ["critic", "socratic", "stretch", "hint_ladder", "pass_through"],
  task_status: ["first_thought", "sparring", "comparing", "owning", "done", "skipped", "abandoned"],
  spar_role: ["user", "ai"],
  hint_rung: ["nudge", "hint", "worked", "reveal"],
} as const;

export const ScaffoldingLevelSchema = z.enum(DB_ENUMS.scaffolding_level);
export const TaskTypeSchema = z.enum(DB_ENUMS.task_type);
export const MuscleSchema = z.enum(DB_ENUMS.muscle);
export const TaskModeSchema = z.enum(DB_ENUMS.task_mode);
export const TaskStatusSchema = z.enum(DB_ENUMS.task_status);
export const SparRoleSchema = z.enum(DB_ENUMS.spar_role);
export const HintRungSchema = z.enum(DB_ENUMS.hint_rung);

export type ScaffoldingLevel = z.infer<typeof ScaffoldingLevelSchema>;
export type TaskType = z.infer<typeof TaskTypeSchema>;
export type Muscle = z.infer<typeof MuscleSchema>;
export type TaskMode = z.infer<typeof TaskModeSchema>;
export type TaskStatus = z.infer<typeof TaskStatusSchema>;
export type SparRole = z.infer<typeof SparRoleSchema>;
export type HintRung = z.infer<typeof HintRungSchema>;

/** tasks.override: a text check constraint, not a Postgres enum. */
export const TaskOverrideSchema = z.enum(["to_mechanical", "to_thinking"]);
export type TaskOverride = z.infer<typeof TaskOverrideSchema>;

/** The six dimensions on the Thinking fitness dashboard (columns on profile_snapshots). */
export const FITNESS_DIMENSIONS = [
  "autonomy",
  "depth",
  "originality",
  "verification",
  "calibration",
  "retention",
] as const;
export type FitnessDimension = (typeof FITNESS_DIMENSIONS)[number];
