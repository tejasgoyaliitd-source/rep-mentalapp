import { heuristicClassify } from "@/lib/ai/heuristics/classifier";
import { runJsonAgent } from "@/lib/ai/run-agent";
import { wrapUserText } from "@/lib/ai/user-text";
import { type AgentResult, type ClassifierOutput, ClassifierOutputSchema } from "@/types/ai";

export const CLASSIFIER_PROMPT = { name: "classifier", version: 1 } as const;

const snake = (v: unknown) =>
  typeof v === "string"
    ? v
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, "_")
    : v;

/** Forgive harmless model quirks before zod sees the reply. */
function normalize(raw: unknown): unknown {
  if (typeof raw !== "object" || raw === null) return raw;
  const r = { ...(raw as Record<string, unknown>) };
  r.type = snake(r.type);
  r.muscle = r.muscle === "" ? null : snake(r.muscle);
  r.mode = snake(r.mode);
  if (r.type === "mechanical") {
    // Mechanical always means: no muscle, straight through, no first-thought screen.
    r.muscle = null;
    r.mode = "pass_through";
    r.first_thought_prompt = null;
  }
  return r;
}

/**
 * Agent 1: is this a thinking task (rep first) or a mechanical one (AI answers instantly)?
 * Never throws. On LLM failure it falls back to the keyword classifier.
 */
export function classifyAsk(ask: string): Promise<AgentResult<ClassifierOutput>> {
  return runJsonAgent({
    agent: "classifier",
    prompt: CLASSIFIER_PROMPT,
    input: wrapUserText("ask", ask),
    schema: ClassifierOutputSchema,
    normalize,
    mock: () => heuristicClassify(ask),
    fallback: () => heuristicClassify(ask),
    maxOutputTokens: 300,
  });
}
