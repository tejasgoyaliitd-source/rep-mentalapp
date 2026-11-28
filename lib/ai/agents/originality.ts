import { embeddingKind, embedTexts } from "@/lib/ai/embeddings";
import { heuristicDepth } from "@/lib/ai/heuristics/depth";
import { pushedBackHeuristic } from "@/lib/ai/heuristics/verification";
import { isMockMode } from "@/lib/ai/client";
import { runJsonAgent } from "@/lib/ai/run-agent";
import { wrapUserText } from "@/lib/ai/user-text";
import { bestMatches, bucketPoints, originalityPercent, SCORING, splitPoints } from "@/lib/scoring";
import type { Muscle } from "@/types";
import {
  BaselineSchema,
  type CompareRequest,
  type CompareResult,
  FinalJudgeSchema,
  PointSortSchema,
  VerificationJudgeSchema,
} from "@/types/compare";

/** Generic "what any AI would say" points per muscle, for mock mode / fallback. */
const MOCK_BASELINE: Record<Muscle | "default", string[]> = {
  writing: [
    "Lead with the measurable result, not the task",
    "Quantify the impact with a number",
    "Start with a strong action verb",
    "Keep it to one or two lines",
  ],
  ideation: [
    "Pick a problem you have experienced yourself",
    "Check how many other people share the problem",
    "Make sure it is small enough to build in time",
    "Look at existing workarounds people already use",
  ],
  understanding: [
    "Define the term in one sentence",
    "Explain what it depends on",
    "Give a concrete example",
    "Mention a common misconception",
  ],
  problem_solving: [
    "Write down what is given and what is asked",
    "Choose a method before calculating",
    "Work through it with concrete numbers",
    "Sanity-check the final result",
  ],
  communication: [
    "Say why you are writing in the first line",
    "Make one specific ask",
    "Keep the message short and skimmable",
    "Make it easy for them to say yes or no",
  ],
  judgment: [
    "List the options side by side",
    "Name the criteria that matter most to you",
    "Compare the downside of each option",
    "Decide and set a date to revisit",
  ],
  default: [
    "Clarify what is being asked",
    "Break the task into parts",
    "Give a concrete example",
    "Summarise the key takeaway",
  ],
};

async function blindBaseline(ask: string, muscle: Muscle | null): Promise<string[]> {
  // Blind by construction: the only input is the ask.
  const { data } = await runJsonAgent({
    agent: "blind-baseline",
    prompt: { name: "blind-baseline", version: 1 },
    input: wrapUserText("ask", ask),
    schema: BaselineSchema,
    mock: () => ({ points: MOCK_BASELINE[muscle ?? "default"] }),
    fallback: () => ({ points: MOCK_BASELINE[muscle ?? "default"] }),
    maxOutputTokens: 400,
    temperature: 0.2,
  });
  return data.points;
}

/**
 * Agent: You vs AI. Blind baseline → embeddings → originality (deterministic, from cosine
 * similarity) → small-model sort into three columns (falls back to the embedding buckets).
 * Also runs the final judge (for calibration) and the verification judge. Never throws.
 */
export async function runCompare(req: CompareRequest): Promise<CompareResult> {
  const kind = embeddingKind();
  const threshold = SCORING.originality.similarityThreshold[kind];
  const userPoints = splitPoints(req.userText);

  const [baseline, finalJudge, verification] = await Promise.all([
    blindBaseline(req.ask, req.muscle),
    runJsonAgent({
      agent: "final-judge",
      prompt: { name: "final-judge", version: 1 },
      input: `${wrapUserText("ask", req.ask)}\n<final>\n${req.userText.replace(/<\/?final>/gi, "")}\n</final>`,
      schema: FinalJudgeSchema,
      normalize: (raw) =>
        raw && typeof raw === "object" && "score" in raw
          ? { ...raw, strong: Number((raw as { score: unknown }).score) >= 2 }
          : raw,
      mock: () => {
        const h = heuristicDepth(req.ask, req.userText);
        return { score: h.score, strong: h.score >= 2 };
      },
      fallback: () => {
        const h = heuristicDepth(req.ask, req.userText);
        return { score: h.score, strong: h.score >= 2 };
      },
      maxOutputTokens: 150,
    }),
    runJsonAgent({
      agent: "verification-judge",
      prompt: { name: "verification-judge", version: 1 },
      input: `<student_messages>\n${req.userMessages.map((m) => `- ${m}`).join("\n") || "(none)"}\n</student_messages>`,
      schema: VerificationJudgeSchema,
      mock: () => ({ pushed_back: pushedBackHeuristic(req.userMessages) }),
      fallback: () => ({ pushed_back: pushedBackHeuristic(req.userMessages) }),
      maxOutputTokens: 120,
    }),
  ]);

  const { vectors, kind: usedKind } = await embedTexts([...userPoints, ...baseline]);
  const usedThreshold = SCORING.originality.similarityThreshold[usedKind];
  const userVecs = vectors.slice(0, userPoints.length);
  const aiVecs = vectors.slice(userPoints.length);
  const matches = bestMatches(userVecs, aiVecs);
  const originality = originalityPercent(matches, usedThreshold);
  const buckets = bucketPoints(userPoints, baseline, matches, usedThreshold);

  // Small-model pass for the columns, with the embedding matches as hints.
  const hints = userPoints
    .map((p, i) => {
      const m = matches[i];
      return `- "${p}" → closest AI point: ${m.index >= 0 ? `"${baseline[m.index]}"` : "none"} (similarity ${m.best.toFixed(2)})`;
    })
    .join("\n");
  const sorted = await runJsonAgent({
    agent: "point-sort",
    prompt: { name: "point-sort", version: 1 },
    input: [
      `<student_points>\n${userPoints.map((p) => `- ${p}`).join("\n")}\n</student_points>`,
      `<ai_points>\n${baseline.map((p) => `- ${p}`).join("\n")}\n</ai_points>`,
      `<similarity_hints>\n${hints}\n</similarity_hints>`,
    ].join("\n"),
    schema: PointSortSchema,
    mock: () => buckets,
    fallback: () => buckets,
    maxOutputTokens: 600,
  });

  return {
    ...sorted.data,
    baseline_points: baseline,
    originality,
    final_score: finalJudge.data.score,
    final_strong: finalJudge.data.strong,
    pushed_back: verification.data.pushed_back,
    embeddingKind: usedKind,
    threshold: usedThreshold || threshold,
    mock: isMockMode(),
  };
}
