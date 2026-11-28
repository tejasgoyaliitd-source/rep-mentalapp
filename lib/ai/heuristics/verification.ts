/**
 * Keyword check for "did the user push back on or question the AI?". Used in mock mode,
 * as the LLM judge's fallback, and for the seed. Pure, so it's unit-tested.
 */
const PUSHBACK =
  /\?|\b(but|why|how come|not sure|disagree|are you sure|is that true|that's wrong|that is wrong|actually|wait|i don'?t think|really\b|source)/i;

export function pushedBackHeuristic(userMessages: string[]): boolean {
  return userMessages.some((m) => PUSHBACK.test(m));
}
