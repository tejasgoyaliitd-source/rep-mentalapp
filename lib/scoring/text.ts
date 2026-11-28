/** Lower-case word tokens. Numbers count as words ("30", "15%"→"15"). */
export function tokenize(text: string): string[] {
  return (
    text
      .toLowerCase()
      .replace(/[‐-―]/g, "-")
      .match(/[a-z0-9]+(?:'[a-z]+)?/g) ?? []
  ).filter(Boolean);
}

/** Set of word n-grams, joined by spaces. Fewer than n tokens → empty set. */
export function ngrams(tokens: string[], n: number): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i + n <= tokens.length; i++) out.add(tokens.slice(i, i + n).join(" "));
  return out;
}

/**
 * Split a user's text into "points": list items, else sentences, else clauses.
 * Deterministic so originality is explainable: one point per idea the user wrote down.
 */
export function splitPoints(text: string): string[] {
  const clean = (s: string) => s.replace(/^\s*(\d+[.)]|[-•*])\s+/, "").trim();
  const minWords = (s: string) => s.split(/\s+/).filter(Boolean).length >= 3;

  const lines = text.split("\n").map(clean).filter(minWords);
  if (lines.length >= 2) return dedupe(lines);

  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map(clean)
    .filter(minWords);
  if (sentences.length >= 2) return dedupe(sentences);

  const clauses = text
    .split(/,\s+|;\s+|\s+(?:and|but|so|because|that)\s+/i)
    .map((s) => clean(s).replace(/[.,;]$/, ""))
    .filter(minWords);
  return dedupe(clauses.length ? clauses : text.trim() ? [text.trim()] : []);
}

function dedupe(points: string[]): string[] {
  const seen = new Set<string>();
  return points.filter((p) => {
    const k = p.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
