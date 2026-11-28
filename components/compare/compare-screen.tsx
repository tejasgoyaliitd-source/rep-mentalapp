"use client";

import { ArrowLeft, Check, Info, Loader2, RotateCcw, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { MuscleBadge } from "@/components/shared/muscle-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { track } from "@/lib/analytics";
import { completeRep } from "@/lib/reps/complete";
import { useRepository } from "@/lib/db/provider";
import type { Repository, TaskDetail } from "@/lib/db/repository";
import { calibrationHit, calibrationLine, independence, ownershipPercent } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import type { Comparison, HintRung } from "@/types";
import type { CompareResult } from "@/types/compare";

type Load =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "error"; message: string }
  | { status: "ready"; detail: TaskDetail; comparison: Comparison };

/** All AI-authored text on this task: spar replies (incl. structured parts) + the blind baseline. */
export function aiTextsFor(detail: TaskDetail, baseline: string[]): string[] {
  const out: string[] = [...baseline];
  for (const t of detail.sparTurns) {
    if (t.role !== "ai") continue;
    out.push(t.content);
    t.payload?.weak_lines?.forEach((w) => out.push(w.why));
    t.payload?.ideas?.forEach((c) => out.push(c.steelman, c.attack));
    t.payload?.ai_ideas?.forEach((i) => out.push(i));
  }
  return out;
}

async function buildComparison(repo: Repository, detail: TaskDetail): Promise<Comparison> {
  const { task, attempts, sparTurns } = detail;
  const latest = attempts.at(-1)!;
  const res = await fetch("/api/compare", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      taskId: task.id,
      ask: task.raw_ask,
      muscle: task.muscle,
      userText: latest.text,
      userMessages: sparTurns.filter((t) => t.role === "user").map((t) => t.content),
    }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "compare failed");
  const r = (await res.json()) as CompareResult;
  const confidence = attempts[0].confidence;
  return repo.saveComparison({
    task_id: task.id,
    only_you: r.only_you,
    both: r.both,
    only_ai: r.only_ai,
    originality: r.originality,
    ownership: ownershipPercent(latest.text, aiTextsFor(detail, r.baseline_points)),
    calibration_hit: calibrationHit(confidence, r.final_strong),
    final_text: null,
    takeaway: null,
    baseline_points: r.baseline_points,
    final_score: r.final_score,
    final_strong: r.final_strong,
    pushed_back: r.pushed_back,
  });
}

export function CompareScreen({ taskId }: { taskId: string }) {
  const { state } = useRepository();
  const repo = state.status === "ready" ? state.repo : null;
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!repo) return;
    let cancelled = false;
    void (async () => {
      try {
        const detail = await repo.getTaskDetail(taskId);
        if (!detail || detail.attempts.length === 0) {
          if (!cancelled) setLoad({ status: "missing" });
          return;
        }
        // Reuse a finished comparison; compute fresh if missing or from before the scoring fields.
        const existing = detail.comparison;
        const comparison =
          existing && existing.final_strong !== null
            ? existing
            : await buildComparison(repo, detail);
        if (!cancelled) {
          setLoad({ status: "ready", detail: { ...detail, comparison }, comparison });
          track("compare_viewed", { taskId, originality: comparison.originality });
        }
      } catch {
        if (!cancelled) setLoad({ status: "error", message: "Couldn't score this rep just now." });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repo, taskId, attempt]);

  if (!repo || load.status === "loading") return <CompareSkeleton />;
  if (load.status === "missing") {
    return (
      <div className="mx-auto mt-10 max-w-md rounded-xl bg-surface p-8 text-center shadow-card ring-1 ring-border">
        <p className="font-semibold">Nothing to compare yet</p>
        <p className="mt-1 text-sm text-muted-foreground">Do a first thought on this rep first.</p>
        <Button asChild className="mt-5 h-11 rounded-xl">
          <Link href="/ask">New ask</Link>
        </Button>
      </div>
    );
  }
  if (load.status === "error") {
    return (
      <div
        className="mx-auto mt-10 max-w-md rounded-xl bg-surface p-8 text-center shadow-card ring-1 ring-border"
        role="alert"
      >
        <p className="font-semibold">{load.message}</p>
        <Button
          variant="outline"
          className="mt-5 h-11 rounded-xl"
          onClick={() => setAttempt((n) => n + 1)}
        >
          <RotateCcw aria-hidden /> Try again
        </Button>
      </div>
    );
  }
  return (
    <CompareView
      key={load.comparison.id}
      repo={repo}
      detail={load.detail}
      comparison={load.comparison}
    />
  );
}

function Stat({ label, value, help }: { label: string; value: string; help: string }) {
  return (
    <div className="rounded-xl bg-surface p-4 shadow-card ring-1 ring-border">
      <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
        {label}
        <span title={help} aria-label={help} className="cursor-help">
          <Info className="size-3.5" aria-hidden />
        </span>
      </p>
      <p className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">{value}</p>
    </div>
  );
}

function Column({
  title,
  items,
  empty,
  tone,
}: {
  title: string;
  items: string[];
  empty: string;
  tone: "you" | "both" | "ai";
}) {
  return (
    <section
      aria-label={title}
      className={cn(
        "rounded-xl p-5 ring-1",
        tone === "you" && "bg-brand-soft ring-brand/30",
        tone === "both" && "bg-surface ring-border",
        tone === "ai" && "bg-muted/60 ring-border",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className={cn("font-semibold", tone === "you" && "text-brand-soft-foreground")}>
          {title}
        </h2>
        <span className="text-sm text-muted-foreground tabular-nums">{items.length}</span>
      </div>
      {tone === "you" ? (
        <p className="mt-1 flex items-center gap-1 text-xs font-medium text-brand">
          <Sparkles className="size-3.5" aria-hidden /> These were yours
        </p>
      ) : null}
      {items.length ? (
        <ul className="mt-4 space-y-2">
          {items.map((it, i) => (
            <li
              key={i}
              className={cn(
                "rounded-lg px-3 py-2 text-[15px] leading-snug",
                tone === "you" ? "bg-surface font-medium shadow-card" : "bg-surface/70",
              )}
            >
              {it}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">{empty}</p>
      )}
    </section>
  );
}

function CompareView({
  repo,
  detail,
  comparison,
}: {
  repo: Repository;
  detail: TaskDetail;
  comparison: Comparison;
}) {
  const router = useRouter();
  const { task, attempts, sparTurns } = detail;
  const first = attempts[0];
  const latest = attempts.at(-1)!;
  const rungs = sparTurns.map((t) => t.hint_rung).filter((r): r is HintRung => r !== null);
  const indep = independence(rungs, task.status === "skipped");
  // Takeaway (not final text) marks it owned: final text may be cleared for privacy.
  const owned = task.status === "done" && comparison.takeaway !== null;

  const [finalText, setFinalText] = useState(comparison.final_text ?? latest.text);
  const [takeaway, setTakeaway] = useState(comparison.takeaway ?? "");
  const [saving, setSaving] = useState(false);
  const [ownership, setOwnership] = useState<number | null>(owned ? comparison.ownership : null);
  const liveOwnership = ownershipPercent(finalText, aiTextsFor(detail, comparison.baseline_points));

  async function save() {
    if (!finalText.trim() || !takeaway.trim() || saving) return;
    setSaving(true);
    try {
      const result = await completeRep(repo, detail, comparison, {
        finalText: finalText.trim(),
        takeaway: takeaway.trim(),
        ownership: liveOwnership,
      });
      setOwnership(liveOwnership);
      track("rep_completed", {
        taskId: task.id,
        ownership: liveOwnership,
        originality: comparison.originality,
      });
      toast.success("Rep done 💪", {
        description: `Ownership ${liveOwnership}% · takeaway saved as a recall card${result.scaffoldingChanged ? ` · coach level now “${result.scaffolding}”` : ""}`,
      });
      setTimeout(() => router.push("/"), 900);
    } catch {
      setSaving(false);
      toast.error("Couldn't save that. Your text is still here, try again.");
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <Link
        href={`/task/${task.id}/spar`}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> Back to spar
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <p className="text-xs font-semibold tracking-wider text-brand uppercase">You vs AI</p>
        {task.muscle ? <MuscleBadge muscle={task.muscle} /> : null}
      </div>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight md:text-3xl">What was yours?</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        We asked an AI the same question without showing it your work. Here&apos;s what only you
        brought.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat
          label="Originality"
          value={`${comparison.originality}%`}
          help="Share of your points that a blind AI answer to the same question didn't come up with."
        />
        <Stat
          label="Independence"
          value={String(indep)}
          help="Starts at 100 for each rep. Every hint rung you took costs a little (5 / 15 / 30 / 50)."
        />
        <div className="col-span-2 rounded-xl bg-surface p-4 shadow-card ring-1 ring-border sm:col-span-1">
          <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
            Calibration
            <span
              title="Your confidence at the first thought vs whether your final take was judged strong."
              className="cursor-help"
            >
              <Info className="size-3.5" aria-hidden />
            </span>
          </p>
          <p className="mt-1 text-sm leading-snug font-medium">
            {calibrationLine(first.confidence, Boolean(comparison.final_strong))}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Column
          title="Only you"
          items={comparison.only_you}
          tone="you"
          empty="Nothing unique yet. Next rep, add one detail only you know."
        />
        <Column
          title="Both"
          items={comparison.both}
          tone="both"
          empty="No overlap. You and the AI went different ways."
        />
        <Column
          title="Only AI"
          items={comparison.only_ai}
          tone="ai"
          empty="The AI didn't add anything you missed. Nice."
        />
      </div>

      <section
        aria-label="Own it"
        className="mt-8 rounded-xl bg-surface p-5 shadow-card ring-1 ring-border md:p-6"
      >
        <h2 className="text-lg font-semibold">Own it</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Write the final version in your own words. Steal ideas from the columns if you like, but
          not their wording.
        </p>
        <Textarea
          value={finalText}
          onChange={(e) => setFinalText(e.target.value)}
          readOnly={owned}
          aria-label="Your final version"
          maxLength={8000}
          className="mt-4 min-h-40 bg-surface px-4 py-3 text-base leading-relaxed md:text-base"
        />
        <p className="mt-2 text-xs text-muted-foreground tabular-nums" aria-live="polite">
          {ownership !== null ? `Ownership ${ownership}%` : `Ownership so far: ${liveOwnership}%`} ·
          share of your final that isn&apos;t copied from AI text (4-word overlap)
        </p>
        <label htmlFor="takeaway" className="mt-5 block text-sm font-medium">
          Your one-line takeaway{" "}
          <span className="font-normal text-muted-foreground">(becomes a recall card)</span>
        </label>
        <Input
          id="takeaway"
          value={takeaway}
          onChange={(e) => setTakeaway(e.target.value)}
          readOnly={owned}
          maxLength={160}
          placeholder="e.g. A bullet is before → after with a number."
          className="mt-2 h-11 text-base md:text-sm"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void save();
          }}
        />
        {owned ? (
          <p className="mt-5 flex items-center gap-1.5 text-sm font-medium text-brand">
            <Check className="size-4" aria-hidden /> Owned. This rep is done.
          </p>
        ) : (
          <Button
            onClick={() => void save()}
            disabled={saving || !finalText.trim() || !takeaway.trim()}
            className="mt-5 h-12 w-full rounded-xl text-base sm:w-auto sm:px-8"
          >
            {saving ? <Loader2 className="animate-spin" aria-hidden /> : <Check aria-hidden />}
            Own it, rep done
          </Button>
        )}
      </section>
    </div>
  );
}

export function CompareSkeleton() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse space-y-5" aria-label="Scoring your rep">
      <div className="h-8 w-1/3 rounded-lg bg-muted" />
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-20 rounded-xl bg-muted" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-56 rounded-xl bg-muted" />
        ))}
      </div>
      <p className="text-sm text-muted-foreground">Asking a blind AI the same question…</p>
    </div>
  );
}
