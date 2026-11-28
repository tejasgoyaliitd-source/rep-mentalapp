import type { LanguageModel } from "ai";
import { z } from "zod";

import { getModel, isMockMode } from "@/lib/ai/client";
import {
  countIdeas,
  type GuardContext,
  keepVerbatimQuotes,
  ruleCheck,
  sanitize,
} from "@/lib/ai/guard";
import { mockSpar, SAFE_MESSAGE } from "@/lib/ai/heuristics/spar";
import { loadPrompt } from "@/lib/ai/prompts";
import { addUsage, generateJson, logAgentCall, ZERO_USAGE } from "@/lib/ai/run-agent";
import type { AgentMeta } from "@/types/ai";
import {
  type GuardReport,
  type GuardViolation,
  type SparRequest,
  type SparResponse,
  SparResponseSchema,
} from "@/types/spar";

export const SPAR_PROMPT_VERSION = 1;
const GUARD_PROMPT = { name: "spar-guard", version: 1 } as const;

const strip = (s: string) => s.replace(/<\/?\s*[a-z_]+\s*>/gi, "");

/** Everything the mode prompt gets, as tagged data. */
function buildInput(req: SparRequest, ctx: GuardContext, answerAllowed: boolean): string {
  const convo = req.history
    .map((t) => `${t.role === "ai" ? "coach" : "user"}: ${strip(t.content)}`)
    .join("\n");
  return [
    `<scaffolding_level>${req.scaffolding}</scaffolding_level>`,
    `<requested_rung>${req.rung ?? "none"}</requested_rung>`,
    `<user_turns_so_far>${ctx.userTurns}</user_turns_so_far>`,
    `<answer_allowed>${answerAllowed}</answer_allowed>`,
    `<user_idea_count>${ctx.userIdeaCount}</user_idea_count>`,
    `<ask>\n${strip(req.ask)}\n</ask>`,
    `<first_attempt>\n${strip(req.firstAttempt)}\n</first_attempt>`,
    `<current_draft>\n${strip(req.currentDraft || req.firstAttempt)}\n</current_draft>`,
    `<conversation>\n${convo || "(none yet: this is your opening turn)"}\n</conversation>`,
    `<latest_user_message>\n${req.message ? strip(req.message) : "(none)"}\n</latest_user_message>`,
  ].join("\n");
}

function isAnswerAllowed(req: SparRequest, ctx: GuardContext): boolean {
  if (req.rung === "reveal") return true;
  if (req.mode === "socratic") return ctx.userTurns >= 1; // after their second try
  if (req.mode === "stretch") return ctx.userIdeaCount >= 3;
  return false; // critic never rewrites; hint_ladder only on reveal
}

/** Drop nulls, coerce numeric strings: harmless model quirks shouldn't cost a retry. */
function normalize(raw: unknown): unknown {
  if (typeof raw !== "object" || raw === null) return raw;
  const r = Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).filter(([, v]) => v !== null),
  );
  if (r.scores && typeof r.scores === "object") {
    r.scores = Object.fromEntries(
      Object.entries(r.scores as Record<string, unknown>).map(([k, v]) => [
        k,
        Math.min(5, Math.max(1, Math.round(Number(v)))),
      ]),
    );
  }
  if (Array.isArray(r.weak_lines)) r.weak_lines = r.weak_lines.slice(0, 3);
  return r;
}

const LlmGuardSchema = z.object({
  rewrote_user_text: z.boolean(),
  gave_away_answer: z.boolean(),
  evidence: z.string().max(500).optional(),
});

async function llmCheck(
  model: LanguageModel,
  req: SparRequest,
  response: SparResponse,
  answerAllowed: boolean,
): Promise<{ violations: GuardViolation[]; usage: AgentMeta["usage"] }> {
  const prompt = loadPrompt(GUARD_PROMPT.name, GUARD_PROMPT.version);
  const reply = [
    response.message,
    ...(response.weak_lines ?? []).map((w) => `- "${w.quote}": ${w.why}`),
    ...(response.ideas ?? []).map((c) => `- ${c.idea} | for: ${c.steelman} | against: ${c.attack}`),
    ...(response.ai_ideas ?? []).map((i) => `- AI idea: ${i}`),
  ].join("\n");
  const gen = await generateJson({
    model,
    instructions: prompt.body,
    input: [
      `<mode>${req.mode}</mode>`,
      `<requested_rung>${req.rung ?? "none"}</requested_rung>`,
      `<answer_allowed>${answerAllowed}</answer_allowed>`,
      `<user_text>\n${strip(req.currentDraft || req.firstAttempt)}\n</user_text>`,
      `<ai_reply>\n${strip(reply)}\n</ai_reply>`,
    ].join("\n"),
    schema: LlmGuardSchema,
    maxOutputTokens: 150,
    timeoutMs: 10_000,
  });
  if (!gen.ok) return { violations: [], usage: gen.usage }; // guard broke: rules already passed
  const v: GuardViolation[] = [];
  const evidence = gen.data.evidence?.slice(0, 280) ?? "";
  if (gen.data.rewrote_user_text) {
    v.push({ kind: "rewrite", field: "*", source: "llm", detail: evidence || "rewrote user text" });
  }
  if (gen.data.gave_away_answer) {
    v.push({
      kind: "answer_dump",
      field: "*",
      source: "llm",
      detail: evidence || "gave the answer",
    });
  }
  return { violations: v, usage: gen.usage };
}

function stricter(violations: GuardViolation[]): string {
  return `

## Your previous reply broke the rules
${violations.map((v) => `- ${v.kind} in ${v.field}: ${v.detail}`).join("\n")}

Write a NEW reply that fixes this, and be stricter than before: do not write any sentence the user could paste into their own text, do not state any answer or final result, do not list ideas of your own. Ask instead.`;
}

export interface SparResult {
  response: SparResponse;
  guard: GuardReport;
  meta: AgentMeta;
}

function logGuard(req: SparRequest, guard: GuardReport): void {
  if (guard.violations.length === 0 || process.env.REPS_AI_QUIET === "1") return;
  console.warn(
    `[guard] ${JSON.stringify({ taskId: req.taskId ?? null, mode: req.mode, rung: req.rung, outcome: guard.outcome, violations: guard.violations })}`,
  );
}

/**
 * Agent 3: the sparring partner. Large model, one prompt per mode. Every reply goes through
 * the guardrail before the user sees it:
 *   rules check (+ small-model check) → if it broke a rule, regenerate ONCE with a stricter
 *   instruction → if it still breaks, sanitize the offending parts. Never throws.
 */
export async function runSpar(req: SparRequest): Promise<SparResult> {
  const started = performance.now();
  const userTexts = [req.firstAttempt, req.currentDraft].filter(Boolean);
  const ctx: GuardContext = {
    mode: req.mode,
    rung: req.rung,
    userTexts,
    userTurns: req.history.filter((t) => t.role === "user").length + (req.message ? 1 : 0),
    userIdeaCount: Math.max(countIdeas(req.currentDraft), countIdeas(req.firstAttempt)),
  };
  const answerAllowed = isAnswerAllowed(req, ctx);
  const meta: AgentMeta = {
    agent: `spar.${req.mode}`,
    mock: false,
    fallback: false,
    shortCircuit: null,
    model: "mock",
    promptVersion: `spar.${req.mode}.v${SPAR_PROMPT_VERSION}`,
    calls: 0,
    latencyMs: 0,
    usage: ZERO_USAGE,
    error: null,
  };
  const done = (response: SparResponse, guard: GuardReport): SparResult => {
    meta.latencyMs = Math.round(performance.now() - started);
    logAgentCall(meta);
    logGuard(req, guard);
    return { response: keepVerbatimQuotes(response, userTexts), guard, meta };
  };

  // ── Mock: canned, but still guarded ──
  if (isMockMode()) {
    meta.mock = true;
    const response = mockSpar(req);
    const violations = ruleCheck(response, ctx);
    return done(
      violations.length ? sanitize(response, violations, SAFE_MESSAGE[req.mode]) : response,
      { outcome: violations.length ? "sanitized" : "clean", violations, llmChecked: false },
    );
  }

  const fallback = (error: string): SparResult => {
    meta.fallback = true;
    meta.error = error.slice(0, 300);
    return done(mockSpar(req), { outcome: "clean", violations: [], llmChecked: false });
  };

  try {
    const prompt = loadPrompt(`spar.${req.mode}`, SPAR_PROMPT_VERSION);
    const { model, modelId } = getModel(prompt.model);
    const { model: small } = getModel("small");
    meta.model = modelId;
    const input = buildInput(req, ctx, answerAllowed);

    const check = async (response: SparResponse) => {
      const cleaned = keepVerbatimQuotes(response, userTexts);
      const rules = ruleCheck(cleaned, ctx);
      if (rules.length) return { cleaned, violations: rules, llm: false };
      const llm = await llmCheck(small, req, cleaned, answerAllowed);
      meta.usage = addUsage(meta.usage, llm.usage);
      return { cleaned, violations: llm.violations, llm: true };
    };

    const gen = async (instructions: string) => {
      const r = await generateJson({
        model,
        instructions,
        input,
        schema: SparResponseSchema,
        normalize,
        maxOutputTokens: 900,
        temperature: 0.4,
        timeoutMs: 40_000,
      });
      meta.calls += r.calls;
      meta.usage = addUsage(meta.usage, r.usage);
      return r;
    };

    const first = await gen(prompt.body);
    if (!first.ok) return fallback(`invalid JSON: ${first.problem}`);
    const c1 = await check(first.data);
    if (c1.violations.length === 0) {
      return done(c1.cleaned, { outcome: "clean", violations: [], llmChecked: c1.llm });
    }

    // Broke a rule: regenerate once, stricter.
    const second = await gen(prompt.body + stricter(c1.violations));
    if (second.ok) {
      const c2 = await check(second.data);
      if (c2.violations.length === 0) {
        return done(c2.cleaned, {
          outcome: "regenerated",
          violations: c1.violations,
          llmChecked: c1.llm || c2.llm,
        });
      }
      return done(sanitize(c2.cleaned, c2.violations, SAFE_MESSAGE[req.mode]), {
        outcome: "sanitized",
        violations: [...c1.violations, ...c2.violations],
        llmChecked: c1.llm || c2.llm,
      });
    }
    return done(sanitize(c1.cleaned, c1.violations, SAFE_MESSAGE[req.mode]), {
      outcome: "sanitized",
      violations: c1.violations,
      llmChecked: c1.llm,
    });
  } catch (e) {
    return fallback(e instanceof Error ? e.message : String(e));
  }
}
