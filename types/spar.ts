import { z } from "zod";

import { HintRungSchema, TaskModeSchema } from "./enums";

/**
 * Spar agent I/O. One response shape for every mode; each mode fills the parts it uses.
 * `message` is the chat line; the rest renders as structure (quotes, scores, idea cards).
 */

const Line = z.string().trim().min(1).max(700);
const Score5 = z.int().min(1).max(5);

export const WeakLineSchema = z.object({
  /** Verbatim from the user's text. Quotes that aren't found in the text are dropped in code. */
  quote: z.string().trim().min(1).max(400),
  why: Line,
});

export const CriticScoresSchema = z.object({
  clarity: Score5,
  specificity: Score5,
  impact: Score5,
  voice: Score5,
});

export const IdeaCardSchema = z.object({
  /** The user's idea, in their words (short). */
  idea: z.string().trim().min(1).max(300),
  steelman: Line,
  attack: Line,
});

export const SparResponseSchema = z.object({
  message: z.string().trim().min(1).max(1500),
  weak_lines: z.array(WeakLineSchema).max(3).optional(),
  scores: CriticScoresSchema.optional(),
  ideas: z.array(IdeaCardSchema).max(8).optional(),
  wild_prompt: Line.optional(),
  /** Stretch only, and only once the user has 3+ ideas of their own. */
  ai_ideas: z.array(Line).max(5).optional(),
});
export type SparResponse = z.infer<typeof SparResponseSchema>;
/** Stored on spar_turns.payload: everything except the chat message. */
export const SparPayloadSchema = SparResponseSchema.omit({ message: true });
export type SparPayload = Omit<SparResponse, "message">;
export type WeakLine = z.infer<typeof WeakLineSchema>;
export type IdeaCard = z.infer<typeof IdeaCardSchema>;

export const SparModeSchema = TaskModeSchema.exclude(["pass_through"]);
export type SparMode = z.infer<typeof SparModeSchema>;

// ── Guardrail report (stored on spar_turns.guard) ──
export const GuardViolationKindSchema = z.enum([
  "rewrite", // rewrote / drafted the user's text
  "answer_dump", // gave the answer when it shouldn't have
  "own_ideas_early", // stretch: listed its own ideas before the user had 3
  "multi_question", // socratic: more than one question
]);
export type GuardViolationKind = z.infer<typeof GuardViolationKindSchema>;

export const GuardViolationSchema = z.object({
  kind: GuardViolationKindSchema,
  detail: z.string().max(300),
  /** "rules" = deterministic check, "llm" = small-model check. */
  source: z.enum(["rules", "llm"]),
  /** Which part of the response broke the rule, e.g. "message", "weak_lines.1.why", "ai_ideas". */
  field: z.string().max(60),
});
export type GuardViolation = z.infer<typeof GuardViolationSchema>;

export const GuardReportSchema = z.object({
  /** clean: first draft passed. regenerated: first failed, retry passed. sanitized: both failed, offending parts removed. */
  outcome: z.enum(["clean", "regenerated", "sanitized"]),
  /** Violations found on the first draft (and the retry, if any). */
  violations: z.array(GuardViolationSchema),
  llmChecked: z.boolean(),
});
export type GuardReport = z.infer<typeof GuardReportSchema>;

// ── API request ──
export const SparTurnInputSchema = z.object({
  role: z.enum(["user", "ai"]),
  content: z.string().max(4000),
});

export const SparRequestSchema = z.object({
  taskId: z.string().max(64).optional(),
  mode: SparModeSchema,
  ask: z.string().trim().min(1).max(4000),
  firstAttempt: z.string().max(8000),
  currentDraft: z.string().max(8000),
  history: z.array(SparTurnInputSchema).max(40),
  /** The new user message, if any. Null on the opening turn and on pure hint requests. */
  message: z.string().max(2000).nullable(),
  rung: HintRungSchema.nullable(),
  scaffolding: z.enum(["full", "guided", "hints", "challenge"]),
});
export type SparRequest = z.infer<typeof SparRequestSchema>;

/** NDJSON events from /api/spar. */
export type SparStreamEvent =
  | { type: "delta"; text: string }
  | {
      type: "final";
      response: SparResponse;
      guard: GuardReport;
      mock: boolean;
      fallback: boolean;
    }
  | { type: "error"; message: string };
