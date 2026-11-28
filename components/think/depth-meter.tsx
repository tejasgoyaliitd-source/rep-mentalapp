import { Lightbulb, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

export interface Verdict {
  score: number;
  passes: boolean;
  feedback: string;
  whatToAdd: string | null;
  /** The exact text that was judged. */
  forText: string;
  mock?: boolean;
}

export function DepthMeter({
  verdict,
  judging,
  failed,
}: {
  verdict: Verdict | null;
  judging: boolean;
  failed: boolean;
}) {
  const score = verdict?.score ?? 0;
  const status = judging
    ? "Checking…"
    : failed
      ? "Couldn't check"
      : verdict
        ? `${score}/3`
        : "Not checked yet";

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <span className="text-sm font-medium">Depth</span>
        <div className="flex gap-1" aria-hidden>
          {[1, 2, 3].map((bar) => (
            <span
              key={bar}
              className={cn(
                "h-2.5 w-8 rounded-full bg-muted transition-colors duration-500",
                verdict && score >= bar && (verdict.passes ? "bg-brand" : "bg-brand/45"),
              )}
            />
          ))}
        </div>
        <span
          className="flex items-center gap-1.5 text-sm text-muted-foreground"
          aria-live="polite"
        >
          {judging ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
          {status}
        </span>
      </div>

      {failed && !judging ? (
        <p className="text-sm text-muted-foreground">
          The judge is taking a breather. No stress, AI&apos;s unlocked anyway.
        </p>
      ) : verdict ? (
        <div className="space-y-1.5 text-sm">
          <p>{verdict.feedback}</p>
          {!verdict.passes && verdict.whatToAdd ? (
            <p className="flex gap-2 text-muted-foreground">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              {verdict.whatToAdd}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Pause typing and I&apos;ll check it. No word count, just a real take.
        </p>
      )}
    </div>
  );
}
