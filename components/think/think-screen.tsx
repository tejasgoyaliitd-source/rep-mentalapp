"use client";

import { ArrowLeft, Check, Loader2, LockKeyhole, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { toast } from "sonner";

import { AiAnswer, type AnswerState } from "@/components/shared/ai-answer";
import { MuscleBadge } from "@/components/shared/muscle-badge";
import { ConfidenceSlider } from "@/components/think/confidence-slider";
import { DepthMeter, type Verdict } from "@/components/think/depth-meter";
import { IdeaInputs, parseIdeas, serializeIdeas } from "@/components/think/idea-inputs";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { track } from "@/lib/analytics";
import { checkDepth, isAbort, streamAnswer } from "@/lib/api/client";
import { useRepository } from "@/lib/db/provider";
import { scrubIfPrivate } from "@/lib/reps/complete";
import { recordRep } from "@/lib/reps/profile-update";
import { repScores } from "@/lib/scoring";
import type { Repository, TaskDetail } from "@/lib/db/repository";
import { cn } from "@/lib/utils";
import type { Attempt, Task } from "@/types";

const AUTOSAVE_MS = 3000;
const PAUSE_MS = 1500;
const MIN_CHARS_TO_AUTOCHECK = 10;

type Load = { status: "loading" } | { status: "missing" } | { status: "ready"; detail: TaskDetail };

/** Loads the task, then hands off to the editor. Refresh-safe: everything comes from the repo. */
export function ThinkScreen({ taskId }: { taskId: string }) {
  const { state } = useRepository();
  const repo = state.status === "ready" ? state.repo : null;
  const [load, setLoad] = useState<Load>({ status: "loading" });

  useEffect(() => {
    if (!repo) return;
    let cancelled = false;
    repo
      .getTaskDetail(taskId)
      .then((detail) => {
        if (!cancelled) setLoad(detail ? { status: "ready", detail } : { status: "missing" });
      })
      .catch(() => {
        if (!cancelled) setLoad({ status: "missing" });
      });
    return () => {
      cancelled = true;
    };
  }, [repo, taskId]);

  if (!repo || load.status === "loading") return <ThinkSkeleton />;
  if (load.status === "missing") {
    return (
      <StateCard
        title="Couldn't find this rep"
        body="It might have been in another browser, or the demo data was reset."
        href="/ask"
        cta="Start a new one"
      />
    );
  }

  const { task, attempts } = load.detail;
  if (task.type !== "thinking" || task.status !== "first_thought") {
    const sparring = task.status === "sparring";
    return (
      <StateCard
        title={sparring ? "You've already unlocked AI on this one" : "This rep has moved on"}
        body={
          sparring ? "Your first thought is saved. Jump back into the spar." : "Fancy another one?"
        }
        href={sparring ? `/task/${task.id}/spar` : "/ask"}
        cta={sparring ? "Go to spar" : "New ask"}
      />
    );
  }

  return <FirstThought key={task.id} repo={repo} task={task} initial={attempts.at(-1) ?? null} />;
}

function FirstThought({
  repo,
  task,
  initial,
}: {
  repo: Repository;
  task: Task;
  initial: Attempt | null;
}) {
  const router = useRouter();
  const isIdeation = task.muscle === "ideation";

  const [text, setText] = useState(initial?.text ?? "");
  const [ideas, setIdeas] = useState(() => parseIdeas(initial?.text ?? ""));
  const content = isIdeation ? serializeIdeas(ideas) : text;
  const [confidence, setConfidence] = useState(initial?.confidence ?? 50);

  const [verdict, setVerdict] = useState<Verdict | null>(() =>
    initial && initial.depth_score !== null
      ? {
          score: initial.depth_score,
          passes: initial.depth_score >= 2,
          feedback: "Picking up where you left off.",
          whatToAdd: initial.depth_score >= 2 ? null : "Add one concrete detail or take a side.",
          forText: initial.text,
        }
      : null,
  );
  const [judging, setJudging] = useState(false);
  const [judgeFailed, setJudgeFailed] = useState(false);
  const [celebrations, setCelebrations] = useState(0);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [skipped, setSkipped] = useState<AnswerState | null>(null);
  const [leaving, setLeaving] = useState(false);

  const attemptId = useRef<string | null>(initial?.id ?? null);
  const seconds = useRef(initial?.seconds_spent ?? 0);
  const lastSaved = useRef(
    initial ? JSON.stringify([initial.text, initial.confidence, initial.depth_score]) : "",
  );
  const saveChain = useRef<Promise<void>>(Promise.resolve());
  const judgeSeq = useRef(0);
  const judgeAbort = useRef<AbortController | null>(null);
  const answerAbort = useRef<AbortController | null>(null);

  const unlocked = Boolean(verdict?.passes) || judgeFailed;

  // ── Save (serialized so two saves never race to create two attempts) ──
  function save(force = false): Promise<void> {
    const snapshot = {
      text: content,
      confidence,
      depth: verdict && verdict.forText === content ? verdict.score : null,
    };
    saveChain.current = saveChain.current.then(async () => {
      const key = JSON.stringify([snapshot.text, snapshot.confidence, snapshot.depth]);
      if (!snapshot.text.trim() || (!force && key === lastSaved.current)) return;
      setSaveState("saving");
      try {
        const fields = {
          text: snapshot.text,
          confidence: snapshot.confidence,
          depth_score: snapshot.depth,
          seconds_spent: seconds.current,
        };
        if (attemptId.current) await repo.updateAttempt(attemptId.current, fields);
        else attemptId.current = (await repo.addAttempt({ task_id: task.id, ...fields })).id;
        lastSaved.current = key;
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    });
    return saveChain.current;
  }

  // ── Time on screen (only while the tab is visible) ──
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") seconds.current += 1;
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // ── Autosave every few seconds + when the tab is hidden or we leave ──
  const onAutosave = useEffectEvent(() => void save());
  useEffect(() => {
    const id = setInterval(onAutosave, AUTOSAVE_MS);
    const onHide = () => document.visibilityState === "hidden" && onAutosave();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onHide);
      onAutosave();
    };
  }, []);

  useEffect(
    () => () => {
      judgeAbort.current?.abort();
      answerAbort.current?.abort();
    },
    [],
  );

  // ── Depth judge ──
  async function runJudge(trigger: "pause" | "manual") {
    const attempt = content;
    if (!attempt.trim()) {
      if (trigger === "manual") toast("Write something first, even one line.");
      return;
    }
    if (trigger === "pause" && verdict?.forText === attempt) return;

    judgeAbort.current?.abort();
    const controller = new AbortController();
    judgeAbort.current = controller;
    const seq = ++judgeSeq.current;
    setJudging(true);

    try {
      const res = await checkDepth(task.raw_ask, attempt, controller.signal);
      if (seq !== judgeSeq.current) return;
      const r = res.result;
      if (r.passes && !verdict?.passes) setCelebrations((n) => n + 1);
      setVerdict({
        score: r.score,
        passes: r.passes,
        feedback: r.feedback,
        whatToAdd: r.what_to_add,
        forText: attempt,
        mock: res.mock,
      });
      setJudgeFailed(false);
      track("first_thought_checked", { taskId: task.id, trigger, score: r.score, mock: res.mock });
    } catch (e) {
      if (isAbort(e) || seq !== judgeSeq.current) return;
      setJudgeFailed(true); // fail open: never block the user because the judge broke
    } finally {
      if (seq === judgeSeq.current) setJudging(false);
    }
  }

  const onPause = useEffectEvent(() => void runJudge("pause"));
  useEffect(() => {
    if (content.trim().length < MIN_CHARS_TO_AUTOCHECK) return;
    const id = setTimeout(onPause, PAUSE_MS);
    return () => clearTimeout(id);
  }, [content]);

  function onEditorKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void runJudge("manual");
    }
  }

  // ── Exits ──
  async function unlock() {
    if (!unlocked || leaving) return;
    setLeaving(true);
    judgeAbort.current?.abort();
    await save(true);
    try {
      await repo.updateTask(task.id, { status: "sparring" });
    } catch {
      // Not fatal for the demo: the spar page can still load the attempt.
    }
    track("ai_unlocked", {
      taskId: task.id,
      score: verdict?.score ?? null,
      confidence,
      seconds: seconds.current,
      judgeFailed,
    });
    router.push(`/task/${task.id}/spar`);
  }

  async function imInAHurry() {
    judgeAbort.current?.abort();
    void save(true);
    void repo
      .updateTask(task.id, { status: "skipped" })
      .then(() => scrubIfPrivate(repo, task.id))
      .catch(() => undefined);
    // A skipped rep is autonomy 0 (and says nothing about the other dimensions).
    void recordRep(
      repo,
      repScores({
        skipped: true,
        rungs: [],
        firstDepth: null,
        confidence: null,
        originality: null,
        finalStrong: null,
        pushedBack: null,
        retention: null,
      }),
    ).catch(() => undefined);
    track("hurry_used", { taskId: task.id, seconds: seconds.current, hadDraft: !!content.trim() });
    toast("No worries, rep skipped.");
    await runHurryAnswer();
  }

  async function runHurryAnswer() {
    answerAbort.current?.abort();
    const controller = new AbortController();
    answerAbort.current = controller;
    setSkipped({ status: "streaming", text: "" });
    try {
      const { text: final, mock } = await streamAnswer(
        task.raw_ask,
        (soFar) => setSkipped({ status: "streaming", text: soFar }),
        controller.signal,
      );
      setSkipped({ status: "done", text: final, mock });
    } catch (e) {
      if (!isAbort(e)) {
        setSkipped({ status: "error", message: "Couldn't get an answer just now. Try again?" });
      }
    }
  }

  // ── Render ──
  if (skipped) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <AskCard task={task} />
        <AiAnswer state={skipped} onRetry={() => void runHurryAnswer()} />
        <div className="flex flex-wrap gap-3">
          <Button asChild className="h-11 rounded-xl">
            <Link href="/ask">Ask something else</Link>
          </Button>
          <Button asChild variant="ghost" className="h-11 rounded-xl">
            <Link href="/">Back to the gym</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href="/ask"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> New ask
      </Link>

      <AskCard task={task} className="mt-4" />

      <div className="mt-8 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-brand uppercase">First thought</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight md:text-[28px] md:leading-tight">
            {task.first_thought_prompt ?? "Write your first take. Rough is fine."}
          </h1>
        </div>
        <SaveIndicator state={saveState} />
      </div>
      <p className="mt-2 text-muted-foreground">
        Rough is totally fine. One honest rep, then AI joins in.
      </p>

      <div className="mt-6">
        {isIdeation ? (
          <IdeaInputs ideas={ideas} onChange={setIdeas} onKeyDown={onEditorKeyDown} />
        ) : (
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onEditorKeyDown}
            aria-label="Your first attempt"
            placeholder="Start anywhere. Bullet points, half sentences, a guess…"
            maxLength={8000}
            className="min-h-44 bg-surface px-4 py-3.5 text-base leading-relaxed shadow-card md:text-base"
          />
        )}
      </div>

      <div className="mt-5">
        <ConfidenceSlider value={confidence} onChange={setConfidence} />
      </div>

      <div className="mt-5 rounded-xl bg-surface p-5 shadow-card ring-1 ring-border">
        <DepthMeter verdict={verdict} judging={judging} failed={judgeFailed} />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            onClick={() => void runJudge("manual")}
            disabled={judging}
            className="h-11 rounded-lg"
          >
            {judging ? <Loader2 className="animate-spin" aria-hidden /> : null}
            Check my rep
          </Button>
          <span className="hidden text-xs text-muted-foreground sm:inline">Ctrl / ⌘ + Enter</span>
          {process.env.NODE_ENV !== "production" && verdict?.mock ? (
            <span className="rounded-full border border-dashed border-border px-2 py-0.5 text-[11px] text-muted-foreground">
              mock judge
            </span>
          ) : null}
        </div>
      </div>

      <div className="mt-6">
        <Button
          key={celebrations}
          onClick={() => void unlock()}
          disabled={!unlocked || leaving}
          className={cn(
            "h-13 w-full rounded-xl text-base transition-all duration-500",
            unlocked
              ? "bg-brand text-brand-foreground shadow-md ring-4 ring-brand/15 hover:bg-brand/90"
              : "bg-muted text-muted-foreground",
            unlocked && celebrations > 0 && "animate-in duration-500 zoom-in-95",
          )}
        >
          {leaving ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : unlocked ? (
            <Sparkles aria-hidden />
          ) : (
            <LockKeyhole aria-hidden />
          )}
          {unlocked ? "Unlock AI" : "Unlock AI after one honest rep"}
        </Button>
        {unlocked && celebrations > 0 ? (
          <p className="mt-2 flex animate-in items-center justify-center gap-1.5 text-sm text-brand duration-700 fade-in">
            <Check className="size-4" aria-hidden /> Rep done. That one&apos;s yours.
          </p>
        ) : null}
      </div>

      <div className="mt-10 text-center">
        <button
          type="button"
          onClick={() => void imInAHurry()}
          className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          I&apos;m in a hurry
        </button>
      </div>
    </div>
  );
}

function AskCard({ task, className }: { task: Task; className?: string }) {
  return (
    <div className={cn("rounded-xl bg-muted/70 p-4", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">You were about to ask</p>
        {task.muscle ? <MuscleBadge muscle={task.muscle} /> : null}
      </div>
      <p className="mt-2 text-[15px] leading-relaxed text-foreground/80">{task.raw_ask}</p>
    </div>
  );
}

function SaveIndicator({ state }: { state: "idle" | "saving" | "saved" | "error" }) {
  const label = { idle: "", saving: "Saving…", saved: "Saved", error: "Not saved" }[state];
  return (
    <span
      className={cn(
        "shrink-0 pb-1 text-xs text-muted-foreground",
        state === "error" && "text-destructive",
      )}
      aria-live="polite"
    >
      {label}
    </span>
  );
}

function StateCard({
  title,
  body,
  href,
  cta,
}: {
  title: string;
  body: string;
  href: string;
  cta: string;
}) {
  return (
    <div className="mx-auto mt-10 max-w-md rounded-xl bg-surface p-8 text-center shadow-card ring-1 ring-border">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
      <Button asChild className="mt-5 h-11 rounded-xl">
        <Link href={href}>{cta}</Link>
      </Button>
    </div>
  );
}

export function ThinkSkeleton() {
  return (
    <div className="mx-auto max-w-2xl animate-pulse space-y-5" aria-label="Loading your rep">
      <div className="h-20 rounded-xl bg-muted" />
      <div className="h-8 w-3/4 rounded-lg bg-muted" />
      <div className="h-44 rounded-xl bg-muted" />
      <div className="h-28 rounded-xl bg-muted" />
    </div>
  );
}
