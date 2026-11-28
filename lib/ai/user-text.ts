/**
 * Wrap user text in a tag for the prompt, stripping any copy of our own tags so a user
 * can't close the block early and smuggle in instructions.
 */
export function wrapUserText(tag: "ask" | "attempt", text: string): string {
  const clean = text.replace(/<\/?\s*(ask|attempt)\s*>/gi, "");
  return `<${tag}>\n${clean}\n</${tag}>`;
}
