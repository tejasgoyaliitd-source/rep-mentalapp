/**
 * Canned answers for mock mode (no LLM_API_KEY), so the mechanical path demos end to end.
 * The table case actually parses the ask, since "format this table" is a demo chip.
 */

function tableFrom(ask: string): string | null {
  const body = ask.includes(":") ? ask.slice(ask.indexOf(":") + 1) : ask;
  const rows = body
    .split(/[,;\n]/)
    .map((segment) =>
      [...segment.matchAll(/([a-z][a-z ]*?)\s+([\d.]+\s*(?:%|ml\/min|mg|g|kg|°c|s|min)?)/gi)].map(
        (m) => [m[1].trim(), m[2].trim()] as const,
      ),
    )
    .filter((pairs) => pairs.length >= 2);
  if (rows.length < 2) return null;

  const headers = rows[0].map(([k]) => k.replace(/\b\w/g, (c) => c.toUpperCase()));
  const unit = (col: number) => rows[0][col][1].replace(/^[\d.\s]+/, "");
  const lines = [
    `| ${headers.join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map(
      (pairs) =>
        `| ${headers
          .map((_, i) => {
            const v = pairs[i]?.[1] ?? "";
            return /^[\d.]+$/.test(v) && unit(i) ? `${v} ${unit(i)}` : v;
          })
          .join(" | ")} |`,
    ),
  ];
  return `Here's your table:\n\n${lines.join("\n")}`;
}

export function mockAnswer(ask: string): string {
  const note = "\n\n_Demo AI: add an LLM key for real answers._";

  const table = /\btable\b/i.test(ask) ? tableFrom(ask) : null;
  if (table) return table + note;

  if (/\btranslat/i.test(ask)) {
    return `Paste the text you want translated and I'll send it straight back in the target language.${note}`;
  }
  if (/\b(formal|polite|professional)\b/i.test(ask)) {
    const draft = ask.split(":").slice(1).join(":").trim();
    return draft
      ? `**More formal version:**\n\nDear Professor,\n\nI'm unable to attend tomorrow's session. I will submit the assignment by Monday. Apologies for the inconvenience.\n\nRegards${note}`
      : `Paste the email and I'll make it more formal while keeping your meaning.${note}`;
  }
  if (/\b(grammar|typo|proofread)\b/i.test(ask)) {
    return `Paste the paragraph and I'll return a corrected version with the changes in **bold**.${note}`;
  }
  return `Here's a straight answer to get you moving:\n\n1. Start with the core of what you asked.\n2. Break it into the 2–3 parts that matter most.\n3. Check each part against what you already know.\n\nThat's the shape of it. With a real model connected, this is where the full answer would go.${note}`;
}
