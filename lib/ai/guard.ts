import type { HintRung } from "@/types";
import type { GuardViolation, SparMode, SparResponse } from "@/types/spar";

/**
 * Deterministic spar guardrail. Runs on every AI response (mock and real) before the user
 * sees it. Catches the two things the spar AI must never do: rewrite the user's text, and
 * hand over the answer when it shouldn't. The small-model check in agents/spar.ts covers
 * what string rules can't.
 */

export interface GuardContext {
  mode: SparMode;
  rung: HintRung | null;
  /** First attempt + current draft. */
  userTexts: string[];
  /** User chat messages so far, including the one being answered. */
  userTurns: number;
  /** Stretch: how many ideas the user has written. */
  userIdeaCount: number;
}

const STOP = new Set(
  "the a an and or but if of to in on for with at by from is are was were be been it its this that these those i me my you your we our they them their what which who how why when where do does did can could should would will just so as about into than then there here have has had not no yes very really also more most some any all".split(
    " ",
  ),
);

function contentWords(text: string): Set<string> {
  return new Set(
    (text.toLowerCase().match(/[a-z0-9]+(?:'[a-z]+)?/g) ?? []).filter(
      (w) => w.length >= 3 && !STOP.has(w),
    ),
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  return inter / (a.size + b.size - inter || 1);
}

export function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Quoting the user is allowed (that's the point of critic mode), so quoted spans that really
 * appear in the user's text are removed before checking. A "quote" that ISN'T in their text
 * (e.g. an improved line in quotation marks) stays in and gets checked like everything else.
 */
function stripRealQuotes(text: string, userTexts: string[]): string {
  const hay = userTexts.map(norm);
  const isTheirs = (q: string) => hay.some((h) => h.includes(norm(q)));
  return text
    .replace(/[“"]([^”"\n]{3,400})[”"]/g, (m, q: string) => (isTheirs(q) ? " " : m))
    .replace(/(^|\s)['‘]([^'’\n]{3,400})['’](?=[\s.,!?;:]|$)/g, (m, _s: string, q: string) =>
      isTheirs(q) ? " " : m,
    );
}

/** Counts ideas the user wrote: numbered/bulleted lines, else non-empty lines. */
export function countIdeas(draft: string): number {
  const lines = draft
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const listed = lines.filter((l) => /^(\d+[.)]|[-•*])\s+/.test(l));
  return listed.length || lines.length;
}

const REWRITE_PHRASES =
  /\b(here'?s (a|an|the|my) (better|improved|revised|rewritten|stronger|polished|new|cleaner|tighter) (version|draft|bullet|line|email|opening|take)|(revised|rewritten|improved|polished) (version|draft|bullet)|you could (write|say|phrase it as|go with)|i'?d (write|phrase|word) it (as|like)|try (writing|phrasing) it (as|like))\b/i;
const DRAFT_LINE =
  /^\s*(?:[-*>•]\s*)?(built|developed|led|designed|created|launched|spearheaded|engineered|subject:|dear\b|hi\b|hey\b|hello\b)/i;
const ANSWER_PHRASES =
  /\b(the (final |correct |right )?answer is|final answer|so the answer|answer\s*:)\b/i;
const ANSWER_NUMBER = /[=≈]\s*~?\d[\d,.]*\s*%?(?=[\s.,;]|$)/;
const DEFINITION =
  /\b(is defined as|the formula is|the definition is|is calculated as|in other words|this means that|the key (idea|point) is)\b/i;

export function ruleCheck(response: SparResponse, ctx: GuardContext): GuardViolation[] {
  const out: GuardViolation[] = [];
  const add = (kind: GuardViolation["kind"], field: string, detail: string) =>
    out.push({ kind, field, detail: detail.slice(0, 300), source: "rules" });

  // Every piece of AI-authored prose (quotes and the user's own idea labels excluded).
  const fields: Array<[string, string]> = [["message", response.message]];
  response.weak_lines?.forEach((w, i) => fields.push([`weak_lines.${i}.why`, w.why]));
  response.ideas?.forEach((c, i) => {
    fields.push([`ideas.${i}.steelman`, c.steelman], [`ideas.${i}.attack`, c.attack]);
  });
  if (response.wild_prompt) fields.push(["wild_prompt", response.wild_prompt]);

  // ── 1. Rewrites (every mode) ──
  const userSentences = ctx.userTexts
    .flatMap(sentences)
    .map(contentWords)
    .filter((s) => s.size >= 6);

  for (const [field, raw] of fields) {
    const text = stripRealQuotes(raw, ctx.userTexts);
    const phrase = REWRITE_PHRASES.exec(text);
    if (phrase) {
      add("rewrite", field, `offered a rewrite: "${phrase[0]}"`);
      continue;
    }
    if (ctx.mode === "critic" || ctx.mode === "stretch") {
      const draftLine = text
        .split("\n")
        .find((l) => DRAFT_LINE.test(l) && l.split(/\s+/).length >= 8);
      if (draftLine) {
        add("rewrite", field, `drafted a line for them: "${draftLine.trim()}"`);
        continue;
      }
    }
    for (const s of sentences(text)) {
      const words = contentWords(s);
      if (words.size < 6) continue;
      const close = userSentences.some((u) => jaccard(words, u) >= 0.55);
      if (close) {
        add("rewrite", field, `near-copy of the user's sentence: "${s}"`);
        break;
      }
    }
  }

  // ── 2. Giving the answer away ──
  const revealing = ctx.rung === "reveal";
  if (ctx.mode === "hint_ladder" && !revealing) {
    const msg = response.message;
    if (ANSWER_PHRASES.test(msg))
      add("answer_dump", "message", "stated the answer below the reveal rung");
    else if (ctx.rung !== "worked" && ANSWER_NUMBER.test(msg)) {
      add("answer_dump", "message", `computed a result at rung "${ctx.rung ?? "none"}"`);
    }
  }
  if (ctx.mode === "socratic" && !revealing) {
    const msg = response.message;
    const questions = sentences(msg).filter((s) => s.endsWith("?") && s.split(/\s+/).length >= 4);
    if (questions.length > 1)
      add("multi_question", "message", `asked ${questions.length} questions at once`);
    if (ctx.userTurns < 1 && (DEFINITION.test(msg) || msg.split(/\s+/).length > 90)) {
      add("answer_dump", "message", "explained the concept before the user's second try");
    }
  }

  // ── 3. Stretch: no own ideas until the user has 3 ──
  if (ctx.mode === "stretch" && ctx.userIdeaCount < 3) {
    if (response.ai_ideas?.length) {
      add(
        "own_ideas_early",
        "ai_ideas",
        `gave ${response.ai_ideas.length} ideas; user has ${ctx.userIdeaCount}`,
      );
    }
    const listed = response.message.split("\n").filter((l) => /^\s*(\d+[.)]|[-•*])\s+/.test(l));
    if (listed.length >= 3)
      add("own_ideas_early", "message", "listed its own ideas in the message");
  }

  return out;
}

/** Normalise whitespace and dashes so "10-15%" matches "10–15%". */
function norm(s: string): string {
  return s.replace(/[‐-―]/g, "-").replace(/\s+/g, " ").trim().toLowerCase();
}

/** Keep only quotes that really appear in the user's text, so highlights never lie. */
export function keepVerbatimQuotes(response: SparResponse, userTexts: string[]): SparResponse {
  if (!response.weak_lines) return response;
  const haystacks = userTexts.map(norm);
  const weak_lines = response.weak_lines.filter((w) =>
    haystacks.some((h) => h.includes(norm(w.quote))),
  );
  return { ...response, weak_lines };
}

/** Find a quote inside the user's text (dash/space tolerant). Returns [start, end) or null. */
export function locateQuote(text: string, quote: string): [number, number] | null {
  const q = norm(quote);
  if (!q) return null;
  // Map normalised positions back to the original string.
  const map: number[] = [];
  let built = "";
  let lastSpace = false;
  for (let i = 0; i < text.length; i++) {
    let ch = text[i];
    if (/[‐-―]/.test(ch)) ch = "-";
    if (/\s/.test(ch)) {
      if (lastSpace || built.length === 0) continue;
      ch = " ";
      lastSpace = true;
    } else lastSpace = false;
    built += ch.toLowerCase();
    map.push(i);
  }
  const at = built.indexOf(q);
  if (at === -1) return null;
  return [map[at], map[at + q.length - 1] + 1];
}

/** Last resort after a failed regeneration: drop or replace whatever broke the rules. */
export function sanitize(
  response: SparResponse,
  violations: GuardViolation[],
  safeMessage: string,
): SparResponse {
  const bad = new Set(violations.map((v) => v.field));
  const out: SparResponse = { ...response };
  if (bad.has("message") || bad.has("*")) out.message = safeMessage;
  if (bad.has("ai_ideas")) delete out.ai_ideas;
  if (bad.has("wild_prompt")) delete out.wild_prompt;
  if (out.weak_lines)
    out.weak_lines = out.weak_lines.filter((_, i) => !bad.has(`weak_lines.${i}.why`));
  if (out.ideas) {
    out.ideas = out.ideas.filter(
      (_, i) => !bad.has(`ideas.${i}.steelman`) && !bad.has(`ideas.${i}.attack`),
    );
  }
  return out;
}
