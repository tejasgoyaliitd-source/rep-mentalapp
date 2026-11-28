"use client";

import { Check, ClipboardX, Loader2, RotateCcw, Timer, Unplug } from "lucide-react";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { toast } from "sonner";

import { MuscleBadge } from "@/components/shared/muscle-badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { track } from "@/lib/analytics";
import { promptById, promptForWeek, UNPLUGGED_SECONDS } from "@/lib/config/unplugged-prompts";
import { useRepository } from "@/lib/db/provider";
import type { Repository } from "@/lib/db/repository";
import { safeStorage } from "@/lib/db/safe-storage";
import { localDay, weekStart } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import type { UnpluggedRep } from "@/types";

const DRAFT_KEY = "reps:unplugged-draft";
interface Draft {
  week: string;
  promptId: string;
  startedAt: number;
  answer: string;
}

function readDraft(week: string): Draft | null {
  try {
    const d = JSON.parse(safeStorage.get(DRAFT_KEY) ?? "null") as Draft | null;
    return d && d.week === week ? d : null;
  } catch {
    return null;
  }
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s % 60)).padStart(2, "0")}`;

export function UnpluggedScreen() {
  const { state, version } = useRepository();
  const repo = state.status === "ready" ? state.repo : null;
  const [done, setDone] = useState<UnpluggedRep | null | undefined>(undefined);
  // The week is read on the client (after load), never during prerender.
  const [week, setWeek] = useState<string | null>(null);

  useEffect(() => {
    if (!repo) return;
    let cancelled = false;
    const thisWeek = localDay(weekStart(new Date()));
    repo
      .listUnpluggedReps()
      .then((reps) => {
        if (cancelled) return;
        setWeek(thisWeek);
        setDone(reps.find((r) => r.week === thisWeek) ?? null);
      })
      .catch(() => {
        if (cancelled) return;
        setWeek(thisWeek);
        setDone(null);
      });
    return () => {
      cancelled = true;
    };
  }, [repo, version]);

  if (!repo || done === undefined || week === null) {
    return (
      <div
        className="mx-auto h-80 max-w-2xl animate-pulse rounded-xl bg-muted"
        aria-label="Loading"
      />
    );
  }
  if (done) return <Result rep={done} />;
  return <Session repo={repo} week={week} onDone={setDone} />;
}

function Session({
  repo,
  week,
  onDone,
}: {
  repo: Repository;
  week: string;
  onDone: (rep: UnpluggedRep) => void;
}) {
  const prompt = promptForWeek(new Date());
  const [draft, setDraft] = useState<Draft | null>(() => readDraft(week));
  const [remaining, setRemaining] = useState(UNPLUGGED_SECONDS);
  const [pasteBlocked, setPasteBlocked] = useState(false);
  const [judging, setJudging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitted = useRef(false);

  function start() {
    const d: Draft = { week, promptId: prompt.id, startedAt: Date.now(), answer: "" };
    safeStorage.set(DRAFT_KEY, JSON.stringify(d));
    setDraft(d);
  }

  function update(answer: string) {
    if (!draft) return;
    const d = { ...draft, answer };
    setDraft(d);
    safeStorage.set(DRAFT_KEY, JSON.stringify(d));
  }

  async function submit() {
    if (!draft || judging || submitted.current) return;
    submitted.current = true;
    setJudging(true);
    setError(null);
    const challenge = promptById(draft.promptId)?.text ?? prompt.text;
    try {
      const res = await fetch("/api/unplugged-judge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ challenge, answer: draft.answer }),
      });
      if (!res.ok) throw new Error("judge failed");
      const { result } = (await res.json()) as {
        result: { clarity: number; depth: number; independence: number; feedback: string };
      };
      const rep = await repo.saveUnpluggedRep({
        week,
        prompt_id: draft.promptId,
        answer: draft.answer,
        clarity: result.clarity,
        depth: result.depth,
        independence: result.independence,
        feedback: result.feedback,
      });
      safeStorage.remove(DRAFT_KEY);
      track("unplugged_done", { promptId: draft.promptId, ...result });
      toast.success("Unplugged rep done 🔌", { description: "Scored by a separate judge." });
      onDone(rep);
    } catch {
      submitted.current = false;
      setJudging(false);
      setError("Couldn't reach the judge. Your answer is saved here, try again.");
    }
  }

  const onTick = useEffectEvent(() => {
    if (!draft) return;
    const left = UNPLUGGED_SECONDS - Math.floor((Date.now() - draft.startedAt) / 1000);
    setRemaining(Math.max(0, left));
    if (left <= 0) void submit();
  });
  useEffect(() => {
    if (!draft) return;
    const id = setInterval(onTick, 250);
    return () => clearInterval(id);
  }, [draft]);

  if (!draft) {
    return (
      <div className="mx-auto max-w-2xl">
        <Header />
        <section className="mt-8 rounded-xl bg-surface p-6 shadow-card ring-1 ring-border">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold tracking-wider text-brand uppercase">
              This week&apos;s challenge
            </p>
            <MuscleBadge muscle={prompt.muscle} />
          </div>
          <p className="mt-3 text-lg leading-snug font-medium">{prompt.text}</p>
          <ul className="mt-5 space-y-1.5 text-sm text-muted-foreground">
            <li>· 5 minutes on the clock, starts when you press start</li>
            <li>· No AI anywhere on this screen, and paste is off</li>
            <li>· A separate judge scores it, seeing only the challenge and your answer</li>
          </ul>
          <Button
            onClick={start}
            className="mt-6 h-12 w-full rounded-xl text-base sm:w-auto sm:px-8"
          >
            <Timer aria-hidden /> Start 5 minutes
          </Button>
        </section>
      </div>
    );
  }

  const challenge = promptById(draft.promptId)?.text ?? prompt.text;
  const low = remaining <= 30;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
          <Unplug className="size-4" aria-hidden /> Unplugged · just you
        </p>
        <p
          className={cn(
            "rounded-full px-3 py-1 font-mono text-lg font-semibold tabular-nums ring-1",
            low ? "bg-warning/15 ring-warning/50" : "bg-surface ring-border",
          )}
          role="timer"
          aria-live={low ? "assertive" : "off"}
          aria-label={`${fmt(remaining)} left`}
        >
          {fmt(remaining)}
        </p>
      </div>
      <p className="mt-4 text-lg leading-snug font-medium">{challenge}</p>
      <Textarea
        value={draft.answer}
        onChange={(e) => update(e.target.value)}
        onPaste={(e) => {
          e.preventDefault();
          setPasteBlocked(true);
        }}
        onDrop={(e) => e.preventDefault()}
        disabled={judging}
        autoFocus
        aria-label="Your answer"
        aria-describedby="paste-note"
        placeholder="Type it out. Messy is fine."
        maxLength={6000}
        className="mt-4 min-h-64 bg-surface px-4 py-3 text-base leading-relaxed shadow-card md:text-base"
      />
      <p
        id="paste-note"
        className={cn(
          "mt-2 flex items-center gap-1.5 text-xs",
          pasteBlocked ? "font-medium text-foreground" : "text-muted-foreground",
        )}
        aria-live="polite"
      >
        <ClipboardX className="size-3.5" aria-hidden />
        {pasteBlocked
          ? "Paste is off for this one. It's a rep for your brain, so type it out. You've got this."
          : "Paste is turned off on this screen, on purpose."}
      </p>
      {error ? (
        <p className="mt-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <Button
        onClick={() => void submit()}
        disabled={judging || !draft.answer.trim()}
        className="mt-5 h-12 w-full rounded-xl text-base sm:w-auto sm:px-8"
      >
        {judging ? <Loader2 className="animate-spin" aria-hidden /> : <Check aria-hidden />}
        {judging ? "Judging…" : remaining === 0 ? "Time's up, submit" : "I'm done"}
      </Button>
    </div>
  );
}

function Header() {
  return (
    <div>
      <p className="text-xs font-semibold tracking-wider text-brand uppercase">Once a week</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight md:text-3xl">Unplugged rep</h1>
      <p className="mt-2 text-muted-foreground">
        Five minutes, zero AI. Bas paanch minute. It shows where your thinking stands on its own.
      </p>
    </div>
  );
}

function Result({ rep }: { rep: UnpluggedRep }) {
  const p = promptById(rep.prompt_id);
  const scores = [
    ["Clarity", rep.clarity],
    ["Depth", rep.depth],
    ["Independence", rep.independence],
  ] as const;
  return (
    <div className="mx-auto max-w-2xl">
      <Header />
      <section
        className="mt-8 rounded-xl bg-surface p-6 shadow-card ring-1 ring-border"
        aria-label="This week's result"
      >
        <p className="flex items-center gap-1.5 text-sm font-medium text-brand">
          <Check className="size-4" aria-hidden /> Done for this week
        </p>
        {p ? <p className="mt-3 font-medium">{p.text}</p> : null}
        <div className="mt-5 grid grid-cols-3 gap-3">
          {scores.map(([label, v]) => (
            <div key={label} className="rounded-xl bg-brand-soft p-4 text-center">
              <p className="text-xs font-medium text-brand-soft-foreground">{label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{v ?? "–"}/5</p>
            </div>
          ))}
        </div>
        {rep.feedback ? <p className="mt-5 text-[15px]">{rep.feedback}</p> : null}
        <details className="mt-5 text-sm">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
            Your answer
          </summary>
          <p className="mt-2 whitespace-pre-wrap">{rep.answer}</p>
        </details>
        <p className="mt-5 text-xs text-muted-foreground">
          Scored by a separate judge that only saw the challenge and your answer. Next challenge on
          Monday.
        </p>
        <div className="mt-5 flex gap-3">
          <Button asChild variant="outline" className="h-11 rounded-xl">
            <Link href="/fitness">See your trend</Link>
          </Button>
          <Button asChild variant="ghost" className="h-11 rounded-xl">
            <Link href="/">
              <RotateCcw aria-hidden /> Back to the gym
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
