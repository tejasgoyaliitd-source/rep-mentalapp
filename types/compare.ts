import { z } from "zod";

import { MuscleSchema } from "./enums";

const Points = z.array(z.string().trim().min(1).max(300)).max(12);

export const BaselineSchema = z.object({ points: Points.min(1) });
export const PointSortSchema = z.object({ only_you: Points, both: Points, only_ai: Points });
export const FinalJudgeSchema = z.object({
  score: z.int().min(0).max(3),
  strong: z.boolean(),
  note: z.string().max(300).optional(),
});
export const VerificationJudgeSchema = z.object({
  pushed_back: z.boolean(),
  evidence: z.string().max(400).optional(),
});

export const CompareRequestSchema = z.object({
  taskId: z.string().max(64).optional(),
  ask: z.string().trim().min(1).max(4000),
  muscle: MuscleSchema.nullable(),
  /** The user's latest take (revised draft, else first thought). */
  userText: z.string().max(8000),
  /** The user's spar messages, for the verification judge. */
  userMessages: z.array(z.string().max(2000)).max(40),
});
export type CompareRequest = z.infer<typeof CompareRequestSchema>;

export interface CompareResult {
  only_you: string[];
  both: string[];
  only_ai: string[];
  baseline_points: string[];
  /** % of the user's points the blind baseline didn't produce. */
  originality: number;
  final_score: number;
  final_strong: boolean;
  pushed_back: boolean;
  embeddingKind: "embeddings" | "local";
  threshold: number;
  mock: boolean;
}
