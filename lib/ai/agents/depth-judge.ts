import { detectFiller, heuristicDepth } from "@/lib/ai/heuristics/depth";
import { runJsonAgent, shortCircuitResult } from "@/lib/ai/run-agent";
import { wrapUserText } from "@/lib/ai/user-text";
import { type AgentResult, type DepthJudgeOutput, DepthJudgeOutputSchema } from "@/types/ai";

export const DEPTH_JUDGE_PROMPT = { name: "depth-judge", version: 1 } as const;
const PROMPT_VERSION = `${DEPTH_JUDGE_PROMPT.name}.v${DEPTH_JUDGE_PROMPT.version}`;

/** If the judge itself breaks, don't punish the user: unlock AI. */
const FAIL_OPEN: DepthJudgeOutput = {
  score: 2,
  passes: true,
  feedback: "Couldn't score this one right now, so it's unlocked. Keep going!",
  what_to_add: null,
};

function normalize(raw: unknown): unknown {
  if (typeof raw !== "object" || raw === null) return raw;
  const r = { ...(raw as Record<string, unknown>) };
  const n = typeof r.score === "string" ? Number(r.score) : r.score;
  if (typeof n === "number" && Number.isFinite(n)) {
    r.score = Math.min(3, Math.max(0, Math.round(n)));
    r.passes = (r.score as number) >= 2; // derived, never trusted from the model
  }
  if (r.passes === true || r.what_to_add === "") r.what_to_add = null;
  return r;
}

/**
 * Agent 2: is the first attempt a real rep? Judges relevance, specificity and commitment,
 * not length. Obvious filler is caught in code before any LLM call. Never throws.
 */
export function judgeDepth(ask: string, attempt: string): Promise<AgentResult<DepthJudgeOutput>> {
  const filler = detectFiller(ask, attempt);
  if (filler) {
    return Promise.resolve(
      shortCircuitResult("depth-judge", PROMPT_VERSION, filler.code, filler.output),
    );
  }

  return runJsonAgent({
    agent: "depth-judge",
    prompt: DEPTH_JUDGE_PROMPT,
    input: `${wrapUserText("ask", ask)}\n${wrapUserText("attempt", attempt)}`,
    schema: DepthJudgeOutputSchema,
    normalize,
    mock: () => heuristicDepth(ask, attempt),
    fallback: () => FAIL_OPEN,
    maxOutputTokens: 250,
  });
}
