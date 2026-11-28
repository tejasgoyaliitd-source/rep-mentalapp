import { SCORING } from "./config";
import { ngrams, tokenize } from "./text";

/**
 * Ownership: % of the final text written in the user's own words.
 * = 100 × (final 4-grams NOT found in any AI text) / (all final 4-grams).
 * Texts shorter than one n-gram can't contain a copied n-gram → 100.
 */
export function ownershipPercent(
  finalText: string,
  aiTexts: string[],
  n: number = SCORING.ownership.ngram,
): number {
  const finalGrams = ngrams(tokenize(finalText), n);
  if (finalGrams.size === 0) return 100;
  const aiGrams = new Set<string>();
  for (const t of aiTexts) for (const g of ngrams(tokenize(t), n)) aiGrams.add(g);
  let copied = 0;
  for (const g of finalGrams) if (aiGrams.has(g)) copied++;
  return Math.round((100 * (finalGrams.size - copied)) / finalGrams.size);
}
