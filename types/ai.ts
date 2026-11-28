import { z } from "zod";

import { MuscleSchema, TaskModeSchema } from "./enums";

/**
 * Agent I/O schemas. LLM JSON is validated against these, and the API routes
 * validate request bodies with the *Request schemas.
 */

const UserFacingLine = z.string().trim().min(1).max(200);

// ── Classifier ──
const ThinkingClassificationSchema = z.object({
  type: z.literal("thinking"),
  muscle: MuscleSchema,
  mode: TaskModeSchema.exclude(["pass_through"]),
  /** One short line the user sees. Should make it easy to override. */
  reason: UserFacingLine,
  /** The task-shaped ask shown on the First thought screen. */
  first_thought_prompt: UserFacingLine,
});

const MechanicalClassificationSchema = z.object({
  type: z.literal("mechanical"),
  muscle: z.null(),
  mode: z.literal("pass_through"),
  reason: UserFacingLine,
  first_thought_prompt: z.null(),
});

export const ClassifierOutputSchema = z.discriminatedUnion("type", [
  ThinkingClassificationSchema,
  MechanicalClassificationSchema,
]);
export type ClassifierOutput = z.infer<typeof ClassifierOutputSchema>;

export const ClassifyRequestSchema = z.object({
  ask: z.string().trim().min(1, "ask is empty").max(4000, "ask is too long (max 4000 chars)"),
});
export type ClassifyRequest = z.infer<typeof ClassifyRequestSchema>;

// ── Depth judge ──
export const DepthJudgeOutputSchema = z
  .object({
    score: z.int().min(0).max(3),
    /** Always score >= 2. Derived in code, never trusted from the model. */
    passes: z.boolean(),
    feedback: UserFacingLine,
    /** One-line hint when it doesn't pass; null when it does. */
    what_to_add: UserFacingLine.nullable(),
  })
  .superRefine((v, ctx) => {
    if (!v.passes && !v.what_to_add) {
      ctx.addIssue({
        code: "custom",
        path: ["what_to_add"],
        message: "what_to_add is required when the attempt does not pass",
      });
    }
  });
export type DepthJudgeOutput = z.infer<typeof DepthJudgeOutputSchema>;

export const DepthRequestSchema = z.object({
  ask: z.string().trim().min(1, "ask is empty").max(4000),
  attempt: z.string().max(8000, "attempt is too long (max 8000 chars)"),
});
export type DepthRequest = z.infer<typeof DepthRequestSchema>;

// ── Shared metadata on every agent result ──
export interface AgentUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface AgentMeta {
  agent: string;
  /** true when no LLM_API_KEY is set and the answer came from keyword heuristics. */
  mock: boolean;
  /** true when the LLM failed (error or invalid JSON twice) and we returned a safe default. */
  fallback: boolean;
  /** Short reason the result skipped the LLM, e.g. "filler" for "idk". */
  shortCircuit: string | null;
  model: string;
  promptVersion: string;
  /** LLM calls made: 0 (mock / short circuit), 1, or 2 (one repair retry). */
  calls: number;
  latencyMs: number;
  usage: AgentUsage;
  error: string | null;
}

export interface AgentResult<T> {
  data: T;
  meta: AgentMeta;
}
