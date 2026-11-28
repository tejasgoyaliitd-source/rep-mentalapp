import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { LanguageModel } from "ai";

/**
 * The single LLM client. Any OpenAI-compatible endpoint works, so switching between
 * Claude, Gemini, OpenRouter etc. is just env vars (see .env.example):
 *
 *   LLM_BASE_URL      e.g. https://openrouter.ai/api/v1
 *   LLM_API_KEY       leave empty for mock mode
 *   LLM_MODEL_SMALL   cheap + fast: classifier, judges
 *   LLM_MODEL_LARGE   only for sparring
 *
 * Server-only: none of these are NEXT_PUBLIC, so they never reach the browser bundle.
 */

export type ModelSize = "small" | "large";

interface LlmConfig {
  baseURL: string;
  apiKey: string;
  models: Record<ModelSize, string>;
}

/** Read lazily so scripts can flip mock mode at runtime. */
function readConfig(): LlmConfig | null {
  const apiKey = process.env.LLM_API_KEY?.trim();
  if (!apiKey) return null;
  const baseURL = process.env.LLM_BASE_URL?.trim() || "https://openrouter.ai/api/v1";
  const small = process.env.LLM_MODEL_SMALL?.trim();
  const large = process.env.LLM_MODEL_LARGE?.trim() || small;
  if (!small || !large) {
    throw new Error("LLM_API_KEY is set but LLM_MODEL_SMALL is missing");
  }
  return { baseURL, apiKey, models: { small, large } };
}

/** No API key → every agent answers from keyword heuristics and says `mock: true`. */
export function isMockMode(): boolean {
  return !process.env.LLM_API_KEY?.trim();
}

let cached: { key: string; provider: ReturnType<typeof createOpenAICompatible> } | null = null;

export function getModel(size: ModelSize): { model: LanguageModel; modelId: string } {
  const config = readConfig();
  if (!config) throw new Error("getModel() called in mock mode");

  const cacheKey = `${config.baseURL}|${config.apiKey}`;
  if (cached?.key !== cacheKey) {
    cached = {
      key: cacheKey,
      provider: createOpenAICompatible({
        name: "llm",
        baseURL: config.baseURL,
        apiKey: config.apiKey,
        includeUsage: true,
      }),
    };
  }
  const modelId = config.models[size];
  return { model: cached.provider.chatModel(modelId), modelId };
}
