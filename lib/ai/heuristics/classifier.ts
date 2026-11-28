import type { Muscle, TaskMode } from "@/types";
import type { ClassifierOutput } from "@/types/ai";

/**
 * Keyword classifier. Used in mock mode (no LLM_API_KEY) and as the fallback when the
 * LLM fails. Deliberately simple: it should be "good enough to demo", not clever.
 */

const MECHANICAL_RULES: Array<[RegExp, string]> = [
  [
    /\b(re)?format\b|\b(as|into) a (clean |nice )?table\b|\bbullet points?\b|\blatex\b|\bmarkdown\b|\bto (json|csv|pdf|excel)\b/i,
    "Just formatting, nothing to train here. AI's got it.",
  ],
  [/\btranslat/i, "Translation is busywork. AI's got it."],
  [
    /\b(fix|correct|check)\b.{0,12}\b(grammar|spelling|typos?)\b|\bproofread/i,
    "Grammar fixes don't need a rep. AI's got it.",
  ],
  [
    /\b(make|rewrite|rephrase|reword)\b.{0,40}\b(more )?(formal|polite|professional|concise|shorter|friendlier)\b/i,
    "It's your text already, just a tone change. AI can handle that.",
  ],
  [
    /\bsummari[sz]e\b.{0,40}\b(paper|article|pdf|report|thread|document|doc|transcript)\b/i,
    "Summarising something you didn't write. AI can do that.",
  ],
  [/\b(cite|citation|apa|mla|bibliograph)/i, "Citations are pure formatting. AI's got it."],
  [
    /\b(schedule|calendar|meeting invite|find a slot|book a)\b/i,
    "Scheduling is admin, not thinking. AI's got it.",
  ],
  [
    /\b(script|regex|boilerplate)\b.{0,60}\b(rename|parse|convert|scrape|match|extract)\b|\brename\b.{0,30}\bfiles?\b/i,
    "Boilerplate code, nothing to learn here. AI's got it.",
  ],
];

const MUSCLE_RULES: Record<Muscle, RegExp[]> = {
  judgment: [
    /\bshould i\b/i,
    /\bwhich (one|offer|option|is (better|smarter))\b/i,
    /\bvs\.?\b|\bversus\b/i,
    /\bis (that|this|it) (right|true|correct|accurate)\b/i,
    /\bworth (it|doing)\b/i,
    /\b(decide|decision|pros and cons|smarter)\b/i,
    /\b(real metric|vanity)\b/i,
  ],
  problem_solving: [
    /\b(guesstimate|estimate)\b/i,
    /\b(probability|chance)\b/i,
    /\b(puzzle|aptitude|riddle)\b/i,
    /\bsql\b|\bquery\b/i,
    /\bhow many\b/i,
    /\bcase:/i,
    /\b(minimum|maximum)\b/i,
    /\b(solve|calculate|debug|bug|error|runs twice)\b/i,
    /\bframeworks?\b/i,
  ],
  understanding: [
    /\bexplain\b/i,
    /\bwhat (is|are|does)\b/i,
    /\bhow (does|do)\b/i,
    /\bdifference between\b/i,
    /\bmix (them|it) up\b/i,
    /\b(revise|revision|endsem|midsem|exam|quiz|chapter)\b/i,
    /\bsummari[sz]e\b/i,
  ],
  ideation: [
    /\bideas?\b/i,
    /\bbrainstorm\b/i,
    /\bnames?\b.{0,20}\b(for|ideas)\b/i,
    /\bpick a (problem|topic)\b/i,
    /\bwhat (metrics|features|topics)\b/i,
    /\bwhat should (i|we) build\b/i,
  ],
  writing: [
    /\b(cv|resume|résumé)\b/i,
    /\bbullet\b(?! points?)/i,
    /\bsop\b|\bstatement of purpose\b/i,
    /\bcover letter\b/i,
    /\bessay\b/i,
    /\bwhy (pm|product)\b/i,
    /\bparagraph\b/i,
  ],
  communication: [
    /\be-?mail\b|\bmail\b/i,
    /\b(message|dm|reply|whatsapp)\b/i,
    /\b(linkedin|post)\b/i,
    /\bpitch\b/i,
    /\binterview(er)?\b|\bhr round\b/i,
    /\bwhat should i say\b/i,
    /\bin \d+ seconds\b/i,
  ],
};

/** Tie-break order when two muscles score the same. */
const PRECEDENCE: Muscle[] = [
  "judgment",
  "problem_solving",
  "communication",
  "writing",
  "ideation",
  "understanding",
];

const DEFAULT_MODE: Record<Muscle, TaskMode> = {
  writing: "critic",
  communication: "critic",
  ideation: "stretch",
  understanding: "socratic",
  problem_solving: "hint_ladder",
  judgment: "socratic",
};

const COPY: Record<Muscle, { reason: string; prompt: string }> = {
  writing: {
    reason: "This needs your voice. Already drafted it? Skip to polish.",
    prompt: "Write your rough version first. Numbers if you have them.",
  },
  communication: {
    reason: "Only you know what you want from them. Already drafted? Skip ahead.",
    prompt: "Draft it rough: what do you want them to do after reading?",
  },
  ideation: {
    reason: "Ideas are the rep. If it's just a list you need, skip ahead.",
    prompt: "Write your 3 ideas first, even rough ones.",
  },
  understanding: {
    reason: "Explaining it yourself is how it sticks. Just need a summary? Skip ahead.",
    prompt: "Explain it like you're teaching a friend.",
  },
  problem_solving: {
    reason: "Take a swing first; hints are there if you get stuck.",
    prompt: "What's your answer, and how did you get there?",
  },
  judgment: {
    reason: "Your call to make, so you go first.",
    prompt: "Which way are you leaning, and what's tipping it?",
  },
};

/** Defaults for a thinking task of this muscle (used when the user overrides to thinking). */
export function thinkingDefaults(muscle: Muscle): {
  mode: Exclude<TaskMode, "pass_through">;
  reason: string;
  firstThoughtPrompt: string;
} {
  return {
    mode: DEFAULT_MODE[muscle] as Exclude<TaskMode, "pass_through">,
    reason: COPY[muscle].reason,
    firstThoughtPrompt: COPY[muscle].prompt,
  };
}

/** Best keyword guess at the muscle, ignoring the mechanical rules. Null if nothing matches. */
export function guessMuscle(ask: string): Muscle | null {
  let best: Muscle | null = null;
  let bestScore = 0;
  for (const muscle of PRECEDENCE) {
    const score = MUSCLE_RULES[muscle].filter((r) => r.test(ask)).length;
    if (score > bestScore) {
      best = muscle;
      bestScore = score;
    }
  }
  return best;
}

export function heuristicClassify(ask: string): ClassifierOutput {
  for (const [pattern, reason] of MECHANICAL_RULES) {
    if (pattern.test(ask)) {
      return {
        type: "mechanical",
        muscle: null,
        mode: "pass_through",
        reason,
        first_thought_prompt: null,
      };
    }
  }

  let best: Muscle | null = null;
  let bestScore = 0;
  for (const muscle of PRECEDENCE) {
    const score = MUSCLE_RULES[muscle].filter((r) => r.test(ask)).length;
    if (score > bestScore) {
      best = muscle;
      bestScore = score;
    }
  }

  if (!best) {
    // Unsure → lean thinking, make overriding easy.
    return {
      type: "thinking",
      muscle: "understanding",
      mode: "socratic",
      reason: "Not sure what kind of task this is, so you go first. Busywork? Skip ahead.",
      first_thought_prompt: "Write your first take, rough is fine.",
    };
  }

  const leaning = /\b(leaning|i think|told me|is (that|this) right)\b/i.test(ask);
  const mode = best === "judgment" && leaning ? "critic" : DEFAULT_MODE[best];
  return {
    type: "thinking",
    muscle: best,
    mode: mode as Exclude<TaskMode, "pass_through">,
    reason: COPY[best].reason,
    first_thought_prompt: COPY[best].prompt,
  };
}
