import type { DepthJudgeOutput } from "@/types/ai";

/**
 * Depth heuristics.
 * - detectFiller runs BEFORE the LLM on every call: obvious non-attempts never cost a token.
 * - heuristicDepth is the mock-mode judge. It counts signals; it cannot judge reasoning quality.
 */

const STOPWORDS = new Set(
  "the a an and or but if of to in on for with at by from is are was were be been it this that these those i me my you your we our they them their what which who how why when where do does did can could should would will just so as about into than then there here have has had not no yes very really also more most some any all".split(
    " ",
  ),
);

function words(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9]+(?:'[a-z]+)?/g) ?? [];
}

function contentWords(text: string): Set<string> {
  return new Set(words(text).filter((w) => w.length >= 3 && !STOPWORDS.has(w)));
}

export type FillerCode = "empty" | "filler" | "keyboard_mash" | "copied_question";

const FILLER_COPY: Record<FillerCode, Pick<DepthJudgeOutput, "feedback" | "what_to_add">> = {
  empty: {
    feedback: "Blank page, no stress. One honest line is enough to start.",
    what_to_add: "Write your first guess, even if you're not sure.",
  },
  filler: {
    feedback: "No worries, everyone starts somewhere. Give it one honest shot.",
    what_to_add: "Write what you think, even a rough guess. Ek line bhi chalegi.",
  },
  keyboard_mash: {
    feedback: "Looks like the keyboard got a rep, not you.",
    what_to_add: "Write one real sentence on how you'd start.",
  },
  copied_question: {
    feedback: "That's the question back. We want your take on it.",
    what_to_add: "Add your own answer or first idea, in your words.",
  },
};

const FILLER_RE =
  /^(idk|i don'?t know|dont know|dunno|no idea|not sure|pass|skip|help|help me|na|n\/a|nil|nothing|none|test|testing|asdf|hm+|ok|okay|yes|no|lol|\?+|\.+)[\s.!?]*$/i;

export function detectFiller(
  ask: string,
  attempt: string,
): { code: FillerCode; output: DepthJudgeOutput } | null {
  const text = attempt.trim();
  const letters = text.replace(/[^a-z]/gi, "");
  const vowelRatio = letters.length
    ? (letters.match(/[aeiou]/gi)?.length ?? 0) / letters.length
    : 0;

  let code: FillerCode | null = null;
  if (text.length === 0) code = "empty";
  // A bare number ("16%") is a committed answer, not filler: let the judge score it.
  else if (FILLER_RE.test(text) || (letters.length < 3 && !/\d/.test(text))) code = "filler";
  else if (
    /(.)\1{4,}/.test(text) ||
    (letters.length >= 5 && vowelRatio < 0.12) ||
    (/asdf|qwer|zxcv|hjkl|jkjk|sdfg/i.test(text) && words(text).length <= 4)
  )
    code = "keyboard_mash";
  else {
    const askWords = contentWords(ask);
    const attemptWords = [...contentWords(text)];
    const fresh = attemptWords.filter((w) => !askWords.has(w));
    const overlap = attemptWords.length - fresh.length;
    // Pasted back = covers most of the ask and adds at most one new word.
    if (fresh.length <= 1 && overlap >= 3 && overlap / Math.max(askWords.size, 1) >= 0.6) {
      code = "copied_question";
    }
  }

  if (!code) return null;
  return { code, output: { score: 0, passes: false, ...FILLER_COPY[code] } };
}

const HEDGE_RE =
  /\b(it depends|depends on|pros and cons|both (are|have)|not sure|maybe|might be|could be|many factors|every factor|hard to say|i need to think)\b/gi;
const COMMIT_RE =
  /\b(i'?d|i would|i'll|i will|i think|i'm going|going with|go with|leaning|my (answer|pick|take|vote)|the answer is|definitely|take the|i choose|i pick|probably)\b/i;
/** Drafts commit by existing: a CV bullet or an email is a position. */
const DRAFT_RE =
  /^\s*(built|developed|led|designed|created|launched|hi|hey|dear|subject:|hello)\b/i;
const ANSWER_RE = /^\s*[~≈]?\d/;

export function heuristicDepth(ask: string, attempt: string): DepthJudgeOutput {
  const text = attempt.trim();
  // Numbers echoed from the question aren't the user being specific.
  const askNumbers = new Set(ask.match(/\d+(\.\d+)?/g) ?? []);
  const numbers = new Set((text.match(/\d+(\.\d+)?/g) ?? []).filter((n) => !askNumbers.has(n)))
    .size;
  const askWords = contentWords(ask);
  // A draft (email, bullet) is on-topic by construction even if it shares no words with the ask.
  const relevant = [...contentWords(text)].some((w) => askWords.has(w)) || DRAFT_RE.test(text);
  // Names, places, acronyms mid-sentence ("Arjun", "August", "APM") are concrete detail.
  const properNouns = (text.match(/(?<![.!?]\s|^)\b[A-Z][a-zA-Z]{1,}\b/g) ?? []).filter(
    (w) => !/^(I|I'm|I'd|I've|Hi|Hey|Dear|One|The|A|An)$/.test(w),
  ).length;
  // "Fintech. Consulting pays more but…": opening with one of the options is a pick.
  const firstSentence = text.split(/[.!\n]/)[0] ?? "";
  const leadsWithPick =
    words(firstSentence).length <= 3 &&
    [...contentWords(firstSentence)].some((w) => askWords.has(w));

  let specificity = 0;
  if (numbers >= 1) specificity++;
  if (numbers >= 2) specificity++;
  if (/(^|\n)\s*(\d+[.)]|-|•)\s/m.test(text) || (text.match(/,/g)?.length ?? 0) >= 3) specificity++;
  if (/\b(because|e\.g\.|for example|such as)\b|→|=/i.test(text)) specificity++;
  if (properNouns >= 2) specificity++;
  specificity = Math.min(specificity, 2);

  const commits =
    COMMIT_RE.test(text) ||
    DRAFT_RE.test(text) ||
    ANSWER_RE.test(text) ||
    /[=≈]\s*~?\d/.test(text) || // lands on a computed answer
    leadsWithPick;
  const hedges = text.match(HEDGE_RE)?.length ?? 0;

  let score = relevant || specificity > 0 ? 1 : 0;
  if (score >= 1 && commits && specificity >= 1) score = 2;
  if (score === 2 && specificity >= 2 && hedges === 0) score = 3;
  if (hedges >= 2) score = Math.min(score, 1);

  if (score >= 2) {
    return {
      score,
      passes: true,
      feedback:
        score === 3
          ? "Specific and you actually took a position. Solid rep."
          : "Real attempt, you committed to something. Unlocking AI.",
      what_to_add: null,
    };
  }
  if (hedges >= 2) {
    return {
      score,
      passes: false,
      feedback: "You've laid out the options but haven't landed anywhere yet.",
      what_to_add: "Pick one for now and name the single thing tipping you.",
    };
  }
  const isExplain = /\b(explain|what (is|are|does)|difference between|how does)\b/i.test(ask);
  if (!commits && !isExplain) {
    return {
      score,
      passes: false,
      feedback: "On topic, but it doesn't commit to an answer yet.",
      what_to_add: "Say what you'd actually go with, even if you're unsure.",
    };
  }
  return {
    score,
    passes: false,
    feedback: "Good start, still a bit general.",
    what_to_add: "Add one concrete detail: a number, an example, or a step.",
  };
}
