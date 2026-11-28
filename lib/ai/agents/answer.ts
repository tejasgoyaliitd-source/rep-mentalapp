import { streamText } from "ai";

import { callSettings, getModel, isMockMode } from "@/lib/ai/client";
import { mockAnswer } from "@/lib/ai/heuristics/answer";
import { loadPrompt } from "@/lib/ai/prompts";
import { logAgentCall } from "@/lib/ai/run-agent";
import { wrapUserText } from "@/lib/ai/user-text";
import type { AgentMeta } from "@/types/ai";

export const ANSWER_PROMPT = { name: "answer", version: 1 } as const;
const PROMPT_VERSION = `${ANSWER_PROMPT.name}.v${ANSWER_PROMPT.version}`;

function baseMeta(): AgentMeta {
  return {
    agent: "answer",
    mock: false,
    fallback: false,
    shortCircuit: null,
    model: "mock",
    promptVersion: PROMPT_VERSION,
    calls: 0,
    latencyMs: 0,
    usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    error: null,
  };
}

/** Word-by-word stream of a canned answer, so mock mode feels like the real thing. */
function mockStream(text: string): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const chunks = text.match(/\S+\s*/g) ?? [text];
  let i = 0;
  return new ReadableStream({
    async pull(controller) {
      if (i >= chunks.length) return controller.close();
      await new Promise((r) => setTimeout(r, 18));
      controller.enqueue(encoder.encode(chunks[i++]));
    },
  });
}

/**
 * The plain "just answer it" path: mechanical tasks and "I'm in a hurry".
 * Streams text/plain. `x-reps-mock: 1` marks mock answers.
 */
export function streamAnswer(ask: string): Response {
  const started = performance.now();
  const meta = baseMeta();

  if (isMockMode()) {
    meta.mock = true;
    logAgentCall(meta);
    return new Response(mockStream(mockAnswer(ask)), {
      headers: { "content-type": "text/plain; charset=utf-8", "x-reps-mock": "1" },
    });
  }

  try {
    const prompt = loadPrompt(ANSWER_PROMPT.name, ANSWER_PROMPT.version);
    const { model, modelId } = getModel(prompt.model);
    meta.model = modelId;
    meta.calls = 1;

    const settings = callSettings(modelId, {
      temperature: 0.3,
      maxOutputTokens: 900,
      timeoutMs: 45_000,
    });
    const result = streamText({
      model,
      instructions: prompt.body,
      prompt: wrapUserText("ask", ask),
      temperature: settings.temperature,
      maxOutputTokens: settings.maxOutputTokens,
      maxRetries: 1,
      timeout: { totalMs: settings.timeoutMs },
      onEnd: ({ usage }) => {
        meta.latencyMs = Math.round(performance.now() - started);
        const inputTokens = usage.inputTokens ?? 0;
        const outputTokens = usage.outputTokens ?? 0;
        meta.usage = { inputTokens, outputTokens, totalTokens: inputTokens + outputTokens };
        logAgentCall(meta);
      },
      onError: ({ error }) => {
        meta.fallback = true;
        meta.error = error instanceof Error ? error.message.slice(0, 300) : String(error);
        meta.latencyMs = Math.round(performance.now() - started);
        logAgentCall(meta);
      },
    });
    return result.toTextStreamResponse({ headers: { "x-reps-mock": "0" } });
  } catch (e) {
    meta.fallback = true;
    meta.error = e instanceof Error ? e.message : String(e);
    logAgentCall(meta);
    return Response.json({ error: "AI is having a moment. Try again?" }, { status: 502 });
  }
}
