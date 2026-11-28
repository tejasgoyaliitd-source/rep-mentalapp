import { countIdeas, sentences } from "@/lib/ai/guard";
import type { HintRung } from "@/types";
import type { IdeaCard, SparMode, SparRequest, SparResponse, WeakLine } from "@/types/spar";

/**
 * Canned sparring for mock mode (no LLM_API_KEY) and the fallback when the model fails.
 * Built from the user's actual text, so critic quotes and stretch cards are real.
 * It never knows the answer, so it never gives one.
 */

const RUNGS: Record<SparMode, Record<HintRung, string>> = {
  critic: {
    nudge: "Nudge: read it as the person you're sending it to. Which line would they skim past?",
    hint: "Hint: the strongest lines have a before and an after. Find the one that has neither.",
    worked:
      "Worked step: list every number you know about this (before, after, how many, how long). Now check which of them actually made it into your text.",
    reveal:
      "Reveal: the biggest gap is that it says what you did, not what changed because of it. You still write the line, but that's the missing piece.",
  },
  socratic: {
    nudge: "Nudge: start from the one thing you're sure of. What is it?",
    hint: "Hint: change one thing at a time. If one input doubles, what happens to the output?",
    worked:
      "Worked step: write it as a sentence, 'when X goes up, Y goes ___ because ___', and fill in the blanks.",
    reveal:
      "Reveal (demo AI): with a real model connected, this is where the full explanation goes. Teach it back to me after.",
  },
  stretch: {
    nudge: "Nudge: which idea would you bet a week on? What have you actually seen that backs it?",
    hint: "Hint: an idea is only as strong as who has the problem badly. Rank yours by that.",
    worked:
      "Worked step: for each idea, write who has it, how often, and what they do today instead. The weakest row tells you what to drop.",
    reveal:
      "Reveal (demo AI): with a real model connected, this is where a full comparison goes. Check it against your ranking.",
  },
  hint_ladder: {
    nudge:
      "Nudge: make it concrete. Pick an actual number of people or things and walk through it.",
    hint: "Hint: split everything into groups, the ones you care about and the ones that just look similar. How big is each group?",
    worked:
      "Worked step: write each group with its size, mark which ones match the condition, then compare the group you want against all the matches. Stop there and do the division yourself.",
    reveal:
      "Reveal (demo AI): with a real model connected, the full worked answer goes here. Compare it with your last try.",
  },
};

export const SAFE_MESSAGE: Record<SparMode, string> = {
  critic: "Which line in your draft would you cut first if you had to, and why?",
  socratic: "Wait, I'm still a bit lost. Can you explain that part again with one example?",
  stretch: "Which of your ideas would you defend in front of the toughest person you know?",
  hint_ladder: "Walk me through your steps. Which one are you least sure about?",
};

// ── Critic ──
const VAGUE =
  /\b(helped|improved|worked on|responsible for|assisted|better|efficiently|various|many|several|passionate|hope|kindly|grateful|guide me|interested in|very|really)\b/i;

/** Verbatim pieces of the draft: lines, else sentences, else comma/"that" clauses. */
function pieces(draft: string): string[] {
  let parts = draft
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 8);
  if (parts.length < 3) parts = sentences(draft).filter((s) => s.length > 8);
  if (parts.length < 3) {
    parts = draft
      .split(/,\s+|\s+that\s+|\s+and\s+/)
      .map((p) => p.trim().replace(/[.,;]$/, ""))
      .filter((p) => p.split(/\s+/).length >= 3);
  }
  return parts;
}

function weakness(piece: string): number {
  let score = 0;
  if (!/\d/.test(piece)) score += 2;
  if (VAGUE.test(piece)) score += 2;
  if (piece.split(/\s+/).length > 22) score += 1;
  return score;
}

function whyFor(piece: string): string {
  const vague = VAGUE.exec(piece)?.[0];
  if (vague && !/\d/.test(piece))
    return `"${vague}" how? What did you actually do, and what changed?`;
  if (/\b(hope|respected|kindly|i am writing|grateful)\b/i.test(piece)) {
    return "Would they miss this line if you cut it?";
  }
  if (!/\d/.test(piece)) return "What's the number here? Before vs after, roughly.";
  return "Is this the part a reader remembers? What's the proof behind it?";
}

function criticScores(draft: string) {
  const numbers = draft.match(/\d+/g)?.length ?? 0;
  const vague = draft.match(new RegExp(VAGUE.source, "gi"))?.length ?? 0;
  const longest = Math.max(...sentences(draft).map((s) => s.split(/\s+/).length), 0);
  const clamp = (n: number) => Math.max(1, Math.min(5, Math.round(n)));
  return {
    clarity: clamp(longest > 30 ? 2 : longest > 20 ? 3 : 4),
    specificity: clamp(1 + numbers * 1.2),
    impact: clamp(/\b(lift|increase|reduc|grew|cut|saved|from .* to|%)/i.test(draft) ? 4 : 2),
    voice: clamp(4 - vague),
  };
}

function mockCritic(req: SparRequest): SparResponse {
  const draft = req.currentDraft || req.firstAttempt;
  const weak_lines: WeakLine[] = pieces(draft)
    .map((p, i) => ({ p, i, w: weakness(p) }))
    .sort((a, b) => b.w - a.w || a.i - b.i)
    .slice(0, 3)
    .sort((a, b) => a.i - b.i)
    .map(({ p }) => ({ quote: p, why: whyFor(p) }));

  let message =
    "Here are the three lines I'd push on. Which would you fix first, and what's the real detail behind it?";
  if (req.message) {
    message = /\d/.test(req.message)
      ? "That number is doing more work than your whole line. Where in your text does it go?"
      : "Go one level deeper: what would someone who was there say about this?";
  }
  return { message, weak_lines, scores: criticScores(draft) };
}

// ── Socratic ──
const JUNIOR = [
  "Wait, I read your explanation and I'm still a bit lost. If you had to explain it with just one example, what would it be?",
  "Okay, that helps. But if you push one thing to the extreme, does it keep getting better or does something break?",
  "Ohh. So how would I spot this in an exam question if they don't name it directly?",
  "I think I get it now. Can you say the whole thing back in two lines so I can write it down?",
];

// ── Stretch ──
function userIdeas(draft: string): string[] {
  const lines = draft
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const listed = lines.filter((l) => /^(\d+[.)]|[-•*])\s+/.test(l));
  return (listed.length ? listed : lines)
    .map((l) => l.replace(/^(\d+[.)]|[-•*])\s+/, ""))
    .slice(0, 6);
}

const STEELMAN = [
  "Strongest case: you've lived this one, so you can show proof instead of opinion.",
  "Strongest case: lots of people have it, and they already hack around it, which means real demand.",
  "Strongest case: it's small enough to actually build and test in a week.",
];
const ATTACK = [
  "Weak spot: who besides you feels this badly enough to change what they do today?",
  "Weak spot: if the fix is obvious, why hasn't someone already done it? What's the catch?",
  "Weak spot: is this a real problem, or just a format you like?",
];

/** The wild-idea slot sends "Wild idea: …" so both the mock and the model can tell it apart. */
export const WILD_PREFIX = /^s*wild idea:s*/i;

function mockStretch(req: SparRequest): SparResponse {
  // Ideas live in whichever version lists more of them (a later draft may be the decision).
  const fromDraft = userIdeas(req.currentDraft);
  const fromFirst = userIdeas(req.firstAttempt);
  const ideas = fromDraft.length >= fromFirst.length ? fromDraft : fromFirst;
  const wild = req.message ? WILD_PREFIX.exec(req.message) : null;
  if (wild) ideas.push(req.message!.slice(wild[0].length).trim().slice(0, 200));
  const cards: IdeaCard[] = ideas.map((idea, i) => ({
    idea: idea.length > 160 ? `${idea.slice(0, 157)}…` : idea,
    steelman: STEELMAN[i % STEELMAN.length],
    attack: ATTACK[i % ATTACK.length],
  }));
  return {
    message: wild
      ? "Added your wild one to the board. Which idea is still standing after the attacks?"
      : "Each idea at its best and its worst. Which one survives?",
    ideas: cards,
    wild_prompt:
      "Now one wild one: what's the idea you'd be slightly embarrassed to suggest out loud?",
  };
}

export function mockSpar(req: SparRequest): SparResponse {
  if (req.rung) {
    const base = { message: RUNGS[req.mode][req.rung] };
    // Keep the structured board visible in these modes even on a hint turn.
    if (req.mode === "critic") return { ...mockCritic({ ...req, message: null }), ...base };
    if (req.mode === "stretch") return { ...mockStretch({ ...req, message: null }), ...base };
    return base;
  }
  const userTurns = req.history.filter((t) => t.role === "user").length + (req.message ? 1 : 0);
  switch (req.mode) {
    case "critic":
      return mockCritic(req);
    case "stretch":
      return mockStretch(req);
    case "socratic":
      // Next junior question it hasn't asked yet (seeded chats may already be long).
      const asked = new Set(req.history.filter((t) => t.role === "ai").map((t) => t.content));
      return {
        message: JUNIOR.find((q) => !asked.has(q)) ?? JUNIOR[userTurns % JUNIOR.length],
      };
    case "hint_ladder":
      return {
        message: req.message
          ? "Okay. Does that step still hold if you try it with actual numbers?"
          : "Walk me through how you got your answer. Which step are you least sure about?",
      };
  }
}

export { countIdeas };
