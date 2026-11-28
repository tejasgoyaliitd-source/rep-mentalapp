"use client";

import { Eye, PencilLine } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { locateQuote } from "@/lib/ai/guard";
import { cn } from "@/lib/utils";
import type { WeakLine } from "@/types/spar";

interface Segment {
  text: string;
  n: number | null;
}

/** Split the user's text into plain + highlighted segments for the quoted weak lines. */
function segmentsFor(text: string, quotes: WeakLine[]): Segment[] {
  const ranges = quotes
    .map((q, i) => {
      const r = locateQuote(text, q.quote);
      return r ? { start: r[0], end: r[1], n: i + 1 } : null;
    })
    .filter((r): r is { start: number; end: number; n: number } => r !== null)
    .sort((a, b) => a.start - b.start);

  const out: Segment[] = [];
  let cursor = 0;
  for (const r of ranges) {
    if (r.start < cursor) continue; // overlapping quote: keep the first
    if (r.start > cursor) out.push({ text: text.slice(cursor, r.start), n: null });
    out.push({ text: text.slice(r.start, r.end), n: r.n });
    cursor = r.end;
  }
  if (cursor < text.length) out.push({ text: text.slice(cursor), n: null });
  return out;
}

export function AttemptPanel({
  text,
  onChange,
  quotes,
  editing,
  onEditingChange,
  saveState,
  confidence,
}: {
  text: string;
  onChange: (text: string) => void;
  quotes: WeakLine[];
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
  saveState: "idle" | "saving" | "saved" | "error";
  confidence: number | null;
}) {
  const segments = segmentsFor(text, quotes);
  const highlighted = segments.some((s) => s.n !== null);

  return (
    <section
      aria-label="Your take"
      className="rounded-xl bg-surface p-5 shadow-card ring-1 ring-border"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Your take</h2>
          <p className="text-xs text-muted-foreground">
            Keep improving it as you spar.
            {confidence !== null ? ` You were ${confidence}% sure at the start.` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "text-xs text-muted-foreground",
              saveState === "error" && "text-destructive",
            )}
            aria-live="polite"
          >
            {{ idle: "", saving: "Saving…", saved: "Saved", error: "Not saved" }[saveState]}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onEditingChange(!editing)}
            aria-pressed={editing}
          >
            {editing ? <Eye aria-hidden /> : <PencilLine aria-hidden />}
            {editing ? "View" : "Edit"}
          </Button>
        </div>
      </div>

      {editing ? (
        <Textarea
          value={text}
          onChange={(e) => onChange(e.target.value)}
          aria-label="Edit your take"
          autoFocus
          maxLength={8000}
          className="mt-4 min-h-56 bg-surface px-4 py-3 text-base leading-relaxed md:text-base"
        />
      ) : (
        <button
          type="button"
          onClick={() => onEditingChange(true)}
          className="mt-4 block w-full rounded-lg text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          aria-label="Your take. Click to edit."
        >
          <p className="text-[15px] leading-7 whitespace-pre-wrap">
            {segments.map((s, i) =>
              s.n !== null ? (
                <mark
                  key={i}
                  className="rounded bg-warning/20 px-0.5 text-foreground underline decoration-warning decoration-2 underline-offset-4"
                >
                  {s.text}
                  <sup className="ml-0.5 text-[10px] font-semibold text-warning">{s.n}</sup>
                </mark>
              ) : (
                <span key={i}>{s.text}</span>
              ),
            )}
          </p>
          {highlighted ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Highlighted: the lines your critic is pushing on.
            </p>
          ) : null}
        </button>
      )}
    </section>
  );
}
