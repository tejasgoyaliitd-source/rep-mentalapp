import { generateText, type LanguageModel, type ModelMessage } from "ai";
import { z } from "zod";

import { callSettings, getModel, isMockMode, modelIdOf } from "@/lib/ai/client";
import { loadPrompt } from "@/lib/ai/prompts";
import type { AgentMeta, AgentResult, AgentUsage } from "@/types/ai";

export const ZERO_USAGE: AgentUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };

/** Pull the JSON object out of a model reply: tolerates ```json fences and chatter around it. */
export function extractJson(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("no JSON object found in the reply");
  return JSON.parse(candidate.slice(start, end + 1));
}

type Validation<T> = { ok: true; data: T } | { ok: false; problem: string };

function validate<S extends z.ZodType>(
  text: string,
  schema: S,
  normalize: (raw: unknown) => unknown,
): Validation<z.infer<S>> {
  let raw: unknown;
  try {
    raw = extractJson(text);
  } catch (e) {
    return { ok: false, problem: `Invalid JSON: ${e instanceof Error ? e.message : String(e)}` };
  }
  const parsed = schema.safeParse(normalize(raw));
  return parsed.success
    ? { ok: true, data: parsed.data }
    : { ok: false, problem: z.prettifyError(parsed.error) };
}

export function addUsage(
  a: AgentUsage,
  u: { inputTokens?: number; outputTokens?: number },
): AgentUsage {
  const inputTokens = a.inputTokens + (u.inputTokens ?? 0);
  const outputTokens = a.outputTokens + (u.outputTokens ?? 0);
  return { inputTokens, outputTokens, totalTokens: inputTokens + outputTokens };
}

export function logAgentCall(meta: AgentMeta): void {
  if (process.env.REPS_AI_QUIET === "1") return; // evals print their own summary
  const { usage, ...rest } = meta;
  console.info(
    `[ai] ${JSON.stringify({ ...rest, in: usage.inputTokens, out: usage.outputTokens, total: usage.totalTokens })}`,
  );
}

export interface JsonAgentSpec<S extends z.ZodType> {
  agent: string;
  prompt: { name: string; version: number };
  /** User message content. Wrap user text in tags so the model treats it as data. */
  input: string;
  schema: S;
  /** Deterministic clean-up before validation (coerce "2" → 2, derive fields, etc.). */
  normalize?: (raw: unknown) => unknown;
  /** Keyword-heuristic answer used in mock mode. */
  mock: () => z.infer<S>;
  /** Safe default when the LLM errors or returns invalid JSON twice. */
  fallback: () => z.infer<S>;
  maxOutputTokens?: number;
  temperature?: number;
}

/**
 * Run one JSON-returning agent:
 *   mock mode → heuristics.
 *   otherwise → call model, extract + normalize + zod-validate,
 *               on failure retry ONCE with the validation error fed back,
 *               then fall back to a safe default. Never throws.
 */
export async function runJsonAgent<S extends z.ZodType>(
  spec: JsonAgentSpec<S>,
): Promise<AgentResult<z.infer<S>>> {
  const started = performance.now();
  const normalize = spec.normalize ?? ((x: unknown) => x);
  const promptVersion = `${spec.prompt.name}.v${spec.prompt.version}`;

  const meta: AgentMeta = {
    agent: spec.agent,
    mock: false,
    fallback: false,
    shortCircuit: null,
    model: "mock",
    promptVersion,
    calls: 0,
    latencyMs: 0,
    usage: ZERO_USAGE,
    error: null,
  };
  const finish = (data: z.infer<S>): AgentResult<z.infer<S>> => {
    meta.latencyMs = Math.round(performance.now() - started);
    logAgentCall(meta);
    return { data, meta };
  };

  if (isMockMode()) {
    meta.mock = true;
    return finish(spec.mock());
  }

  try {
    const prompt = loadPrompt(spec.prompt.name, spec.prompt.version);
    const { model, modelId } = getModel(prompt.model);
    meta.model = modelId;

    const gen = await generateJson({
      model,
      instructions: prompt.body,
      input: spec.input,
      schema: spec.schema,
      normalize,
      maxOutputTokens: spec.maxOutputTokens,
      temperature: spec.temperature,
    });
    meta.calls = gen.calls;
    meta.usage = gen.usage;
    if (gen.ok) return finish(gen.data);
    meta.error = `invalid JSON after retry: ${gen.problem.slice(0, 300)}`;
  } catch (e) {
    meta.error = e instanceof Error ? e.message.slice(0, 300) : String(e);
  }

  meta.fallback = true;
  return finish(spec.fallback());
}

export type GenerateJsonResult<T> =
  | { ok: true; data: T; calls: number; usage: AgentUsage }
  | { ok: false; problem: string; calls: number; usage: AgentUsage };

/**
 * One model call that must return JSON matching `schema`. If the reply doesn't validate,
 * retry ONCE with the problem fed back. Throws only on network/provider errors.
 */
export async function generateJson<S extends z.ZodType>(opts: {
  model: LanguageModel;
  instructions: string;
  input: string;
  schema: S;
  normalize?: (raw: unknown) => unknown;
  maxOutputTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}): Promise<GenerateJsonResult<z.infer<S>>> {
  const normalize = opts.normalize ?? ((x: unknown) => x);
  const messages: ModelMessage[] = [{ role: "user", content: opts.input }];
  let usage = ZERO_USAGE;
  let problem = "";

  const settings = callSettings(modelIdOf(opts.model), {
    temperature: opts.temperature ?? 0,
    maxOutputTokens: opts.maxOutputTokens ?? 400,
    timeoutMs: opts.timeoutMs ?? 20_000,
  });

  for (let call = 1; call <= 2; call++) {
    const result = await generateText({
      model: opts.model,
      instructions: opts.instructions,
      messages,
      temperature: settings.temperature,
      maxOutputTokens: settings.maxOutputTokens,
      maxRetries: 1, // network-level retry; JSON repair is handled here
      timeout: { totalMs: settings.timeoutMs },
    });
    usage = addUsage(usage, result.usage);

    const checked = validate(result.text, opts.schema, normalize);
    if (checked.ok) return { ok: true, data: checked.data, calls: call, usage };

    problem = checked.problem;
    messages.push(
      { role: "assistant", content: result.text },
      {
        role: "user",
        content: `That reply failed validation:\n${checked.problem}\n\nReply again with ONLY the corrected JSON object. No prose, no code fences.`,
      },
    );
  }
  return { ok: false, problem, calls: 2, usage };
}

/** For agents that answer without calling the model (e.g. "idk" short-circuits). */
export function shortCircuitResult<T>(
  agent: string,
  promptVersion: string,
  reason: string,
  data: T,
): AgentResult<T> {
  const meta: AgentMeta = {
    agent,
    mock: isMockMode(),
    fallback: false,
    shortCircuit: reason,
    model: "none",
    promptVersion,
    calls: 0,
    latencyMs: 0,
    usage: ZERO_USAGE,
    error: null,
  };
  logAgentCall(meta);
  return { data, meta };
}
