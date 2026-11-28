import { describe, expect, it } from "vitest";

import { localEmbedding } from "@/lib/ai/embeddings";
import {
  bestMatches,
  bucketPoints,
  cosine,
  ngrams,
  originalityPercent,
  ownershipPercent,
  splitPoints,
  tokenize,
} from "@/lib/scoring";

describe("tokenize / ngrams", () => {
  it("lower-cases and keeps numbers", () => {
    expect(tokenize("QA coverage went from 10–15% to 100%!")).toEqual([
      "qa",
      "coverage",
      "went",
      "from",
      "10",
      "15",
      "to",
      "100",
    ]);
  });
  it("returns no n-grams for text shorter than n", () => {
    expect(ngrams(["a", "b", "c"], 4).size).toBe(0);
    expect([...ngrams(["a", "b", "c", "d", "e"], 4)]).toEqual(["a b c d", "b c d e"]);
  });
});

describe("ownershipPercent (4-gram overlap)", () => {
  const ai = ["Lead with the measurable result, not the task you did."];
  it("is 100 when nothing is copied", () => {
    expect(ownershipPercent("Built a tool that audited every call", ai)).toBe(100);
  });
  it("is 0 when the final is entirely an AI sentence", () => {
    expect(ownershipPercent("Lead with the measurable result, not the task you did.", ai)).toBe(0);
  });
  it("counts the copied share of 4-grams", () => {
    // 8 tokens → 5 four-grams; "lead with the measurable" + "with the measurable result" copied = 2/5.
    expect(ownershipPercent("lead with the measurable result for my bullet", ai)).toBe(60);
  });
  it("treats very short finals as fully owned", () => {
    expect(ownershipPercent("ok", ai)).toBe(100);
  });
  it("ignores case, punctuation and dash style", () => {
    expect(ownershipPercent("LEAD with THE measurable", ["lead — with the measurable"])).toBe(0);
  });
});

describe("splitPoints", () => {
  it("uses list items when present", () => {
    expect(
      splitPoints(
        "1. placement chaos across groups\n2. ai over reliance everywhere\n3. a gym tracker app",
      ),
    ).toEqual([
      "placement chaos across groups",
      "ai over reliance everywhere",
      "a gym tracker app",
    ]);
  });
  it("falls back to clauses for a single sentence", () => {
    expect(
      splitPoints("Built an audit tool, took coverage to every call, lifting scores by 30%"),
    ).toHaveLength(3);
  });
  it("handles empty text", () => {
    expect(splitPoints("   ")).toEqual([]);
  });
});

describe("originality", () => {
  it("cosine is 1 for identical, 0 for orthogonal or zero vectors", () => {
    expect(cosine([1, 2, 3], [1, 2, 3])).toBeCloseTo(1);
    expect(cosine([1, 0], [0, 1])).toBe(0);
    expect(cosine([0, 0], [1, 1])).toBe(0);
  });
  it("is the share of user points below the threshold", () => {
    const matches = [
      { best: 0.9, index: 0 },
      { best: 0.2, index: 1 },
      { best: 0.1, index: -1 },
      { best: 0.85, index: 1 },
    ];
    expect(originalityPercent(matches, 0.8)).toBe(50);
    expect(originalityPercent(matches, 0.95)).toBe(100);
    expect(originalityPercent([], 0.8)).toBe(0);
  });
  it("buckets matched points into both and leaves the rest", () => {
    const user = ["quantify the impact with a number", "my week sitting with QA"];
    const ai = ["Quantify the impact with a number", "Keep it to one line"];
    const m = bestMatches(user.map(localEmbedding), ai.map(localEmbedding));
    const b = bucketPoints(user, ai, m, 0.35);
    expect(b.both).toEqual(["quantify the impact with a number"]);
    expect(b.only_you).toEqual(["my week sitting with QA"]);
    expect(b.only_ai).toEqual(["Keep it to one line"]);
  });
});
