import { z } from "zod";

import { heuristicDepth } from "@/lib/ai/heuristics/depth";
import { runJsonAgent } from "@/lib/ai/run-agent";
import type { AgentResult } from "@/types/ai";

const Score = z.int().min(1).max(5);
export const UnpluggedJudgeSchema = z.object({
  clarity: Score,
  depth: Score,
  independence: Score,
  feedback: z.string().trim().min(1).max(240),
});
export type UnpluggedJudgeOutput = z.infer<typeof UnpluggedJudgeSchema>;

export const UnpluggedJudgeRequestSchema = z.object({
  challenge: z.string().trim().min(1).max(600),
  answer: z.string().max(6000),
});

const clamp5 = (n: number) => Math.max(1, Math.min(5, Math.round(n)));

/** Mock: depth from the depth heuristic, clarity from sentence length, independence from first-person + specifics. */
export function heuristicUnplugged(challenge: string, answer: string): UnpluggedJudgeOutput {
  const words = answer.trim().split(/\s+/).filter(Boolean);
  if (words.length < 5) {
    return {
      clarity: 1,
      depth: 1,
      independence: 1,
      feedback: "Five minutes is enough for a few honest lines. Give it a real go next week.",
    };
  }
  const d = heuristicDepth(challenge, answer).score; // 0–3
  const sentences = answer.split(/[.!?\n]+/).filter((s) => s.trim());
  const avgLen = words.length / Math.max(1, sentences.length);
  const personal = /\b(i|i'd|i'll|my|we|our)\b/i.test(answer) ? 1 : 0;
  const specific = /\d/.test(answer) ? 1 : 0;
  return {
    clarity: clamp5(avgLen > 35 ? 2 : avgLen > 22 ? 3 : 4),
    depth: clamp5(1 + d * 1.3),
    independence: clamp5(2 + personal + specific + (d >= 2 ? 1 : 0)),
    feedback:
      d >= 2
        ? "You took a real position with specifics. Next time, name the trade-off out loud."
        : "Clear start. Push one level deeper next time: why, and what would change your mind?",
  };
}

/**
 * Agent: the unplugged rep judge. Deliberately separate from everything else: it gets ONLY
 * the challenge and the answer, so the AI isn't grading its own homework. Never throws.
 */
export function judgeUnplugged(
  challenge: string,
  answer: string,
): Promise<AgentResult<UnpluggedJudgeOutput>> {
  const clean = (s: string) => s.replace(/<\/?\s*(challenge|answer)\s*>/gi, "");
  return runJsonAgent({
    agent: "unplugged-judge",
    prompt: { name: "unplugged-judge", version: 1 },
    input: `<challenge>\n${clean(challenge)}\n</challenge>\n<answer>\n${clean(answer)}\n</answer>`,
    schema: UnpluggedJudgeSchema,
    normalize: (raw) => {
      if (!raw || typeof raw !== "object") return raw;
      const r = { ...(raw as Record<string, unknown>) };
      for (const k of ["clarity", "depth", "independence"])
        if (r[k] !== undefined) r[k] = clamp5(Number(r[k]));
      return r;
    },
    mock: () => heuristicUnplugged(challenge, answer),
    fallback: () => heuristicUnplugged(challenge, answer),
    maxOutputTokens: 200,
  });
}
