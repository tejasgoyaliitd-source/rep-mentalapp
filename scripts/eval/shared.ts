import { isMockMode } from "@/lib/ai/client";
import type { AgentMeta } from "@/types/ai";

/** `--mock` forces mock mode even if LLM_API_KEY is set. */
export function setupEval(name: string): void {
  if (process.argv.includes("--mock")) delete process.env.LLM_API_KEY;
  process.env.REPS_AI_QUIET = "1";
  const mode = isMockMode()
    ? "MOCK (keyword heuristics, not the prompt)"
    : `LLM ${process.env.LLM_MODEL_SMALL}`;
  console.log(`\n${name}  ·  ${mode}\n`);
}

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export function printTable(headers: string[], rows: string[][], widths: number[]): void {
  const line = (cells: string[]) =>
    cells.map((c, i) => cut(c.replace(/\s+/g, " "), widths[i]).padEnd(widths[i])).join("  ");
  console.log(line(headers));
  console.log(widths.map((w) => "─".repeat(w)).join("  "));
  for (const r of rows) console.log(line(r));
}

export function summariseMeta(metas: AgentMeta[]): string {
  const tokens = metas.reduce((s, m) => s + m.usage.totalTokens, 0);
  const latency = metas.reduce((s, m) => s + m.latencyMs, 0);
  const fallbacks = metas.filter((m) => m.fallback).length;
  const retries = metas.filter((m) => m.calls === 2).length;
  return `tokens ${tokens} · avg latency ${Math.round(latency / Math.max(metas.length, 1))}ms · repair retries ${retries} · fallbacks ${fallbacks}`;
}
