"use client";

import type { ClassifierOutput, DepthJudgeOutput } from "@/types/ai";
import type { SparRequest, SparStreamEvent } from "@/types/spar";

/** What the agent routes return (see lib/api/agent-route.ts). */
export interface AgentResponse<T> {
  result: T;
  mock: boolean;
  fallback: boolean;
  meta: { model: string; promptVersion: string; latencyMs: number };
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function postJson<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(data?.error ?? `Request failed (${res.status})`, res.status);
  }
  return (await res.json()) as T;
}

export function classify(ask: string, signal?: AbortSignal) {
  return postJson<AgentResponse<ClassifierOutput>>("/api/classify", { ask }, signal);
}

export function checkDepth(ask: string, attempt: string, signal?: AbortSignal) {
  return postJson<AgentResponse<DepthJudgeOutput>>("/api/depth", { ask, attempt }, signal);
}

/** Streams /api/answer, calling onText with the full text so far. Resolves with the final text. */
export async function streamAnswer(
  ask: string,
  onText: (textSoFar: string) => void,
  signal?: AbortSignal,
): Promise<{ text: string; mock: boolean }> {
  const res = await fetch("/api/answer", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ask }),
    signal,
  });
  if (!res.ok || !res.body) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(data?.error ?? `Request failed (${res.status})`, res.status);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    onText(text);
  }
  if (!text.trim()) throw new ApiError("Empty answer", 502);
  return { text, mock: res.headers.get("x-reps-mock") === "1" };
}

export const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError";

/** Streams /api/spar (NDJSON). onText gets the message so far; resolves with the vetted final event. */
export async function streamSpar(
  body: SparRequest,
  onText: (textSoFar: string) => void,
  signal?: AbortSignal,
): Promise<Extract<SparStreamEvent, { type: "final" }>> {
  const res = await fetch("/api/spar", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(data?.error ?? `Request failed (${res.status})`, res.status);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      const event = JSON.parse(line) as SparStreamEvent;
      if (event.type === "delta") {
        text += event.text;
        onText(text);
      } else if (event.type === "final") return event;
      else throw new ApiError(event.message, 502);
    }
  }
  throw new ApiError("Stream ended early", 502);
}
