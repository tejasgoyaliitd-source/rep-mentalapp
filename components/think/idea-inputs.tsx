"use client";

import { Textarea } from "@/components/ui/textarea";

const PLACEHOLDERS = ["First idea", "Second idea (wild is fine)", "Third idea"];

/** "1. a\n2. b\n3. c" ⇄ ["a", "b", "c"]. Stored as one attempt text. */
export function serializeIdeas(ideas: string[]): string {
  return ideas
    .map((t, i) => (t.trim() ? `${i + 1}. ${t.trim().replace(/\s*\n\s*/g, " ")}` : ""))
    .filter(Boolean)
    .join("\n");
}

export function parseIdeas(text: string): string[] {
  const ideas = ["", "", ""];
  let matched = false;
  for (const line of text.split("\n")) {
    const m = /^\s*([123])[.)]\s*(.*)$/.exec(line);
    if (m) {
      ideas[Number(m[1]) - 1] = m[2];
      matched = true;
    }
  }
  if (!matched && text.trim()) ideas[0] = text.trim();
  return ideas;
}

export function IdeaInputs({
  ideas,
  onChange,
  onKeyDown,
}: {
  ideas: string[];
  onChange: (ideas: string[]) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
}) {
  return (
    <ol className="space-y-3">
      {ideas.map((idea, i) => (
        <li key={i} className="flex gap-3">
          <span
            className="mt-2.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand-soft-foreground"
            aria-hidden
          >
            {i + 1}
          </span>
          <Textarea
            value={idea}
            aria-label={`Idea ${i + 1}`}
            placeholder={PLACEHOLDERS[i]}
            onChange={(e) => onChange(ideas.map((v, j) => (j === i ? e.target.value : v)))}
            onKeyDown={onKeyDown}
            rows={2}
            maxLength={1500}
            className="min-h-14 bg-surface px-3 py-2.5 text-base md:text-base"
          />
        </li>
      ))}
    </ol>
  );
}
