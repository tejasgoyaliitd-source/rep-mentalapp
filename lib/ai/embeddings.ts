import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { embedMany } from "ai";

import { tokenize } from "@/lib/scoring/text";

/**
 * Embeddings for originality. Any OpenAI-compatible /embeddings endpoint:
 *   EMBEDDINGS_API_KEY, EMBEDDINGS_MODEL, EMBEDDINGS_BASE_URL (defaults to LLM_BASE_URL).
 * Without them we use a local hashed bag-of-words vector, so originality still works in mock
 * mode; it just measures word overlap rather than meaning. Each kind has its own threshold.
 */
export type EmbeddingKind = "embeddings" | "local";

const DIMS = 512;
const STOP = new Set(
  "the a an and or but if of to in on for with at by from is are was were be been it its this that these those i me my you your we our they what which who how why when where do does did can could should would will just so as about into than then there here have has had not no very really also more most some any all".split(
    " ",
  ),
);

/** Cheap stemming so "audits"/"audited"/"auditing" land in the same bucket. */
function stem(w: string): string {
  return w.replace(/(ing|ed|es|s|ly)$/, "");
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h) % DIMS;
}

/** Local fallback: hashed counts of stemmed content words + word bigrams. */
export function localEmbedding(text: string): number[] {
  const v = new Array<number>(DIMS).fill(0);
  const words = tokenize(text)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map(stem);
  words.forEach((w, i) => {
    v[hash(w)] += 1;
    if (i > 0) v[hash(`${words[i - 1]} ${w}`)] += 0.5;
  });
  return v;
}

export function embeddingKind(): EmbeddingKind {
  return process.env.EMBEDDINGS_API_KEY?.trim() && process.env.EMBEDDINGS_MODEL?.trim()
    ? "embeddings"
    : "local";
}

export async function embedTexts(
  texts: string[],
): Promise<{ vectors: number[][]; kind: EmbeddingKind; tokens: number }> {
  if (texts.length === 0) return { vectors: [], kind: embeddingKind(), tokens: 0 };
  if (embeddingKind() === "local") {
    return { vectors: texts.map(localEmbedding), kind: "local", tokens: 0 };
  }
  try {
    const provider = createOpenAICompatible({
      name: "embeddings",
      baseURL:
        process.env.EMBEDDINGS_BASE_URL?.trim() ||
        process.env.LLM_BASE_URL?.trim() ||
        "https://openrouter.ai/api/v1",
      apiKey: process.env.EMBEDDINGS_API_KEY!.trim(),
    });
    const { embeddings, usage } = await embedMany({
      model: provider.embeddingModel(process.env.EMBEDDINGS_MODEL!.trim()),
      values: texts,
      maxRetries: 1,
    });
    return { vectors: embeddings, kind: "embeddings", tokens: usage.tokens ?? 0 };
  } catch (e) {
    // Never block the compare screen on the embeddings provider.
    console.warn(
      `[ai] embeddings failed, using local vectors: ${e instanceof Error ? e.message : e}`,
    );
    return { vectors: texts.map(localEmbedding), kind: "local", tokens: 0 };
  }
}
