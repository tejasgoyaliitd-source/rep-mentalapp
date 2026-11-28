import { describe, expect, it } from "vitest";

import { callSettings } from "@/lib/ai/client";

const wanted = { temperature: 0, maxOutputTokens: 250, timeoutMs: 10_000 };

describe("callSettings", () => {
  it("drops temperature and raises limits for Claude models", () => {
    expect(callSettings("claude-haiku-5-5", wanted)).toEqual({
      temperature: undefined,
      maxOutputTokens: 4000,
      timeoutMs: 30_000,
    });
  });

  it("keeps limits that are already above the Claude floors", () => {
    const big = { temperature: 0.4, maxOutputTokens: 9000, timeoutMs: 45_000 };
    expect(callSettings("claude-sonnet-5-5", big)).toEqual({
      temperature: undefined,
      maxOutputTokens: 9000,
      timeoutMs: 45_000,
    });
  });

  it("leaves other providers untouched", () => {
    expect(callSettings("google/gemini-2.5-flash", wanted)).toEqual(wanted);
    expect(callSettings("gpt-5-mini", wanted)).toEqual(wanted);
  });
});
