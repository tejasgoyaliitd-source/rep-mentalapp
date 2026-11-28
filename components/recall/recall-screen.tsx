"use client";

import { ArrowRight, Check, Eye, Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { useRepository } from "@/lib/db/provider";
import { isDue, previewIntervals, type RecallRating, reviewCard } from "@/lib/recall/fsrs";
import { recordRep } from "@/lib/reps/profile-update";
import { retentionScore } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import type { RecallCard } from "@/types";

const RATINGS: Array<{ r: RecallRating; label: string; key: string; tone: string }> = [
  {
    r: "again",
    label: "Again",
    key: "1",
    tone: "hover:bg-destructive/10 hover:ring-destructive/40",
  },
  { r: "hard", label: "Hard", key: "2", tone: "hover:bg-warning/10 hover:ring-warning/50" },
  { r: "good", label: "Good", key: "3", tone: "hover:bg-brand-soft hover:ring-brand/40" },
  { r: "easy", label: "Easy", key: "4", tone: "hover:bg-success/10 hover:ring-success/50" },
];

export function RecallScreen() {
  const { state, version } = useRepository();
  const repo = state.status === "ready" ? state.repo : null;
  const [cards, setCards] = useState<RecallCard[] | null>(null);
  const [queue, setQueue] = useState<string[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reviewed, setReviewed] = useState(0);

  useEffect(() => {
    if (!repo) return;
    let cancelled = false;
    repo
      .listRecallCards()
      .then((all) => {
        if (cancelled) return;
        setCards(all);
        setQueue(all.filter((c) => isDue(c.fsrs_state)).map((c) => c.id));
      })
      .catch(() => !cancelled && setCards([]));
    return () => {
      cancelled = true;
    };
  }, [repo, version]);

  const current = cards?.find((c) => c.id === queue[0]) ?? null;

  async function rate(r: RecallRating) {
    if (!repo || !current || saving) return;
    setSaving(true);
    try {
      const now = new Date();
      const updated = await repo.updateRecallCard(
        current.id,
        reviewCard(current.fsrs_state, r, now),
      );
      const next = cards!.map((c) => (c.id === updated.id ? updated : c));
      setCards(next);
      // "Again" brings the card back at the end of this session.
      setQueue((q) => (r === "again" ? [...q.slice(1), q[0]] : q.slice(1)));
      setRevealed(false);
      setReviewed((n) => n + 1);
      track("recall_reviewed", { cardId: current.id, rating: r });
      const retention = retentionScore(
        next.map((c) => c.fsrs_state),
        now,
      );
      if (retention !== null) void recordRep(repo, { retention }).catch(() => undefined);
    } catch {
      toast.error("Couldn't save that review. Try again.");
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (
        !current ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return;
      if (!revealed && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed) {
        const hit = RATINGS.find((x) => x.key === e.key);
        if (hit) void rate(hit.r);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!cards)
    return (
      <div
        className="mx-auto h-72 max-w-xl animate-pulse rounded-xl bg-muted"
        aria-label="Loading cards"
      />
    );

  const header = (
    <div>
      <p className="text-xs font-semibold tracking-wider text-brand uppercase">Recall</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight md:text-3xl">Recall cards</h1>
      <p className="mt-2 text-muted-foreground">
        Your own takeaways, coming back right before you&apos;d forget them. Try to remember first,
        then flip.
      </p>
    </div>
  );

  if (!current) {
    const upcoming = [...cards].sort((a, b) => a.fsrs_state.due.localeCompare(b.fsrs_state.due))[0];
    return (
      <div className="mx-auto max-w-xl">
        {header}
        <div className="mt-8 rounded-xl bg-surface p-8 text-center shadow-card ring-1 ring-border">
          <Check className="mx-auto size-8 text-brand" aria-hidden />
          <p className="mt-3 font-semibold">
            {reviewed ? `Nice, ${reviewed} reviewed. All caught up.` : "All caught up"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {upcoming
              ? `Next card comes back ${new Date(upcoming.fsrs_state.due).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}.`
              : "Finish a rep and your takeaway becomes your first card."}
          </p>
          <Button asChild className="mt-5 h-11 rounded-xl">
            <Link href="/">
              Back to the gym <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const intervals = previewIntervals(current.fsrs_state);
  return (
    <div className="mx-auto max-w-xl">
      {header}
      <p className="mt-6 text-sm text-muted-foreground tabular-nums" aria-live="polite">
        {queue.length} left
      </p>
      <section
        aria-label="Recall card"
        className="mt-2 rounded-xl bg-surface p-6 shadow-card ring-1 ring-border md:p-8"
      >
        <p className="text-xs font-medium text-muted-foreground">Front</p>
        <p className="mt-2 text-lg leading-snug font-medium">{current.front}</p>
        {revealed ? (
          <div className="mt-6 animate-in border-t border-border pt-6 duration-300 fade-in">
            <p className="text-xs font-medium text-muted-foreground">Back</p>
            <p className="mt-2 text-[17px] leading-relaxed">{current.back}</p>
            {current.task_id ? (
              <Link
                href={`/task/${current.task_id}/compare`}
                className="mt-3 inline-block text-sm text-brand hover:underline"
              >
                Open the rep
              </Link>
            ) : null}
          </div>
        ) : null}
      </section>

      {revealed ? (
        <div
          className="mt-4 grid grid-cols-4 gap-2"
          role="group"
          aria-label="How well did you remember?"
        >
          {RATINGS.map(({ r, label, key, tone }) => (
            <button
              key={r}
              type="button"
              disabled={saving}
              onClick={() => void rate(r)}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center rounded-xl bg-surface text-sm font-medium ring-1 ring-border transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-60",
                tone,
              )}
            >
              {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : label}
              <span className="text-xs font-normal text-muted-foreground tabular-nums">
                {intervals[r]} · {key}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <Button onClick={() => setRevealed(true)} className="mt-4 h-12 w-full rounded-xl text-base">
          <Eye aria-hidden /> Show answer <span className="text-xs opacity-70">(space)</span>
        </Button>
      )}
    </div>
  );
}
