"use client";

import { ArrowRight, Brain, Loader2, RotateCcw, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { AiAnswer, type AnswerState } from "@/components/shared/ai-answer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { track } from "@/lib/analytics";
import { classify, isAbort, streamAnswer } from "@/lib/api/client";
import { MUSCLE_COPY } from "@/lib/config/muscles";
import { guessMuscle, thinkingDefaults } from "@/lib/ai/heuristics/classifier";
import { useRepository } from "@/lib/db/provider";
import type { Repository } from "@/lib/db/repository";
import { cn } from "@/lib/utils";
import type { TaskOverride } from "@/types";
import type { ClassifierOutput } from "@/types/ai";

const PLACEHOLDERS = [
  "write my sop intro",
  "which offer should i take",
  "explain le chatelier's principle",
  "a cv bullet for my internship project",
  "ideas for my btp topic",
];

const CHIPS = [
  { label: "CV bullet", ask: "write a cv bullet for the call audit tool i built in my internship" },
  {
    label: "Assignment idea",
    ask: "help me pick a problem for my hiring assignment, it has to be something i've faced firsthand",
  },
  { label: "Exam concept", ask: "explain le chatelier's principle for my thermo endsem" },
  {
    label: "Cold email",
    ask: "write a cold email to a senior alum asking for a referral at a fintech",
  },
  {
    label: "Which offer?",
    ask: "which internship offer should i take, fintech in bangalore or consulting in gurgaon?",
  },
  {
    label: "Format this table",
    ask: "format this as a table: run 1 flow 0.5 yield 62%, run 2 flow 1.0 yield 71%, run 3 flow 1.5 yield 68%",
  },
];

const LOADING_LINES = [
  "Checking if this needs your brain or just AI's…",
  "Reading the room…",
  "Picking the right muscle…",
];

type Phase =
  | { kind: "idle" }
  | { kind: "classifying" }
  | { kind: "error"; message: string }
  | {
      kind: "classified";
      ask: string;
      result: ClassifierOutput;
      mock: boolean;
      taskId: string | null;
    };

const isDev = process.env.NODE_ENV !== "production";

/**
 * Mechanical tasks are logged as pass-throughs the moment they're answered.
 * Thinking tasks are only created when the user actually starts the rep, so browsing
 * the example chips doesn't leave a trail of empty "in progress" reps.
 */
async function createTaskFor(
  repo: Repository,
  ask: string,
  r: ClassifierOutput,
  override: TaskOverride | null = null,
) {
  const task = await repo.createTask({
    raw_ask: ask,
    type: r.type,
    muscle: r.muscle,
    mode: r.mode,
    status: r.type === "mechanical" ? "done" : "first_thought",
    first_thought_prompt: r.first_thought_prompt,
    override,
  });
  return task.id;
}

export function AskScreen({ initialAsk = "" }: { initialAsk?: string }) {
  const router = useRouter();
  const { state } = useRepository();
  const repo = state.status === "ready" ? state.repo : null;

  const [ask, setAsk] = useState(initialAsk);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [answer, setAnswer] = useState<AnswerState>({ status: "idle" });
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [loadingTick, setLoadingTick] = useState(0);
  const answerAbort = useRef<AbortController | null>(null);

  useEffect(() => {
    const id = setInterval(() => setPlaceholderIndex((i) => (i + 1) % PLACEHOLDERS.length), 3000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (phase.kind !== "classifying") return;
    const id = setInterval(() => setLoadingTick((t) => t + 1), 1600);
    return () => clearInterval(id);
  }, [phase.kind]);

  useEffect(() => () => answerAbort.current?.abort(), []);

  function stopAnswer() {
    answerAbort.current?.abort();
    answerAbort.current = null;
  }

  async function runAnswer(text: string) {
    stopAnswer();
    const controller = new AbortController();
    answerAbort.current = controller;
    setAnswer({ status: "streaming", text: "" });
    try {
      const { text: final, mock } = await streamAnswer(
        text,
        (soFar) => setAnswer({ status: "streaming", text: soFar }),
        controller.signal,
      );
      setAnswer({ status: "done", text: final, mock });
    } catch (e) {
      if (isAbort(e)) return;
      setAnswer({
        status: "error",
        message: "Couldn't get an answer just now. Give it another go.",
      });
    }
  }

  async function submit(raw: string) {
    const text = raw.trim();
    if (!text || !repo || phase.kind === "classifying") return;
    stopAnswer();
    setAnswer({ status: "idle" });
    setPhase({ kind: "classifying" });
    track("ask_submitted", { length: text.length });

    try {
      const res = await classify(text);
      let taskId: string | null = null;
      if (res.result.type === "mechanical") {
        try {
          taskId = await createTaskFor(repo, text, res.result);
        } catch {
          // Saving failed (e.g. Supabase down). The answer still streams; we just don't log it.
        }
      }
      setPhase({ kind: "classified", ask: text, result: res.result, mock: res.mock, taskId });
      track("classified", {
        taskId,
        type: res.result.type,
        muscle: res.result.muscle,
        mock: res.mock,
        fallback: res.fallback,
      });
      if (res.result.type === "mechanical") void runAnswer(text);
    } catch (e) {
      setPhase({
        kind: "error",
        message:
          e instanceof Error && e.message.includes("slow down")
            ? e.message
            : "Couldn't reach the coach just now.",
      });
    }
  }

  /** Classifier said thinking, user says it's just busywork. */
  async function overrideToMechanical() {
    if (phase.kind !== "classified" || !repo) return;
    const result: ClassifierOutput = {
      type: "mechanical",
      muscle: null,
      mode: "pass_through",
      reason: "Fair enough, AI's on it.",
      first_thought_prompt: null,
    };
    let taskId: string | null = null;
    try {
      taskId = await createTaskFor(repo, phase.ask, result, "to_mechanical");
    } catch {
      // Not fatal: still answer.
    }
    setPhase({ ...phase, result, taskId });
    track("override_used", { taskId, to: "mechanical", ask: phase.ask });
    void runAnswer(phase.ask);
  }

  /** Classifier said thinking and the user agrees: create the task now and go. */
  async function startClassifiedRep() {
    if (phase.kind !== "classified" || !repo) return;
    try {
      const id = await createTaskFor(repo, phase.ask, phase.result);
      router.push(`/task/${id}/think`);
    } catch {
      setPhase({ kind: "error", message: "Couldn't save this rep. Try once more?" });
    }
  }

  /** Classifier said mechanical (or failed), user wants to think first. */
  async function startThinking(text: string, existingTaskId: string | null, override: boolean) {
    if (!repo) return;
    stopAnswer();
    // No keyword signal (e.g. "format this table" overridden to thinking): neutral prompt.
    const guessed = guessMuscle(text);
    const muscle = guessed ?? "writing";
    const d = thinkingDefaults(muscle);
    const patch = {
      type: "thinking" as const,
      muscle,
      mode: d.mode,
      status: "first_thought" as const,
      first_thought_prompt: guessed
        ? d.firstThoughtPrompt
        : "Have a go yourself first: what would your version look like?",
      override: override ? ("to_thinking" as const) : null,
    };
    try {
      const id = existingTaskId
        ? (await repo.updateTask(existingTaskId, patch)).id
        : (await repo.createTask({ raw_ask: text, ...patch })).id;
      if (override) track("override_used", { taskId: id, to: "thinking", ask: text });
      router.push(`/task/${id}/think`);
    } catch {
      setPhase({ kind: "error", message: "Couldn't save this rep. Try once more?" });
    }
  }

  function onChange(value: string) {
    setAsk(value);
    if (phase.kind === "classified" || phase.kind === "error") {
      stopAnswer();
      setAnswer({ status: "idle" });
      setPhase({ kind: "idle" });
    }
  }

  const busy = phase.kind === "classifying";

  return (
    <div className="mx-auto max-w-2xl">
      <p className="text-xs font-semibold tracking-wider text-brand uppercase">
        Ek rep pehle, phir AI
      </p>
      <label htmlFor="ask" className="mt-2 block text-2xl font-semibold tracking-tight md:text-3xl">
        What were you about to ask AI?
      </label>
      <p className="mt-2 text-muted-foreground">
        Paste it as-is. Busywork goes straight to AI; thinking tasks start with your take.
      </p>

      <form
        className="mt-6"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(ask);
        }}
      >
        <div className="rounded-xl bg-surface p-2 shadow-card ring-1 ring-border focus-within:ring-2 focus-within:ring-ring">
          <Textarea
            id="ask"
            value={ask}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                void submit(ask);
              }
            }}
            placeholder={`e.g. ${PLACEHOLDERS[placeholderIndex]}`}
            rows={3}
            maxLength={4000}
            className="min-h-28 resize-none border-0 bg-transparent px-3 py-2 text-base shadow-none focus-visible:ring-0 md:text-base"
          />
          <div className="flex items-center justify-between gap-3 px-2 pb-1">
            <span className="hidden text-xs text-muted-foreground sm:inline">
              Ctrl / ⌘ + Enter to send
            </span>
            <Button
              type="submit"
              disabled={!ask.trim() || busy || !repo}
              className="ml-auto h-11 rounded-lg px-5"
            >
              {busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {busy ? "Checking" : "Go"}
              {!busy ? <ArrowRight aria-hidden /> : null}
            </Button>
          </div>
        </div>
      </form>

      <div className="mt-4 flex flex-wrap gap-2" aria-label="Try an example">
        {CHIPS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            disabled={busy || !repo}
            onClick={() => {
              onChange(chip.ask);
              void submit(chip.ask);
            }}
            className="rounded-full border border-border bg-surface px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:border-brand/40 hover:bg-brand-soft hover:text-brand-soft-foreground disabled:opacity-50"
          >
            {chip.label}
          </button>
        ))}
      </div>

      <div className="mt-8 space-y-4" aria-live="polite">
        {phase.kind === "classifying" ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-brand" aria-hidden />
            {LOADING_LINES[loadingTick % LOADING_LINES.length]}
          </p>
        ) : null}

        {phase.kind === "error" ? (
          <div className="rounded-xl bg-surface p-5 shadow-card ring-1 ring-border" role="alert">
            <p className="font-medium">{phase.message}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Retry, or skip the check and start your rep anyway.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => void submit(ask)}>
                <RotateCcw aria-hidden /> Try again
              </Button>
              <Button variant="ghost" onClick={() => void startThinking(ask.trim(), null, false)}>
                I&apos;ll think first
              </Button>
            </div>
          </div>
        ) : null}

        {phase.kind === "classified" ? (
          <ClassifiedCard
            phase={phase}
            onStartRep={() => void startClassifiedRep()}
            onOverrideToMechanical={() => void overrideToMechanical()}
            onOverrideToThinking={() => void startThinking(phase.ask, phase.taskId, true)}
          />
        ) : null}

        <AiAnswer
          state={answer}
          onRetry={phase.kind === "classified" ? () => void runAnswer(phase.ask) : undefined}
        />
      </div>
    </div>
  );
}

function ClassifiedCard({
  phase,
  onStartRep,
  onOverrideToMechanical,
  onOverrideToThinking,
}: {
  phase: Extract<Phase, { kind: "classified" }>;
  onStartRep: () => void;
  onOverrideToMechanical: () => void;
  onOverrideToThinking: () => void;
}) {
  const { result, mock } = phase;
  const thinking = result.type === "thinking";

  return (
    <div className="animate-in rounded-xl bg-surface p-5 shadow-card ring-1 ring-border duration-300 fade-in slide-in-from-bottom-1 md:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium",
            thinking ? "bg-brand-soft text-brand-soft-foreground" : "bg-muted text-foreground",
          )}
        >
          {thinking ? (
            <Brain className="size-4" aria-hidden />
          ) : (
            <Zap className="size-4" aria-hidden />
          )}
          {thinking && result.muscle
            ? `Thinking task · ${MUSCLE_COPY[result.muscle].name} muscle`
            : "Mechanical · go ahead"}
        </span>
        {isDev && mock ? (
          <span className="rounded-full border border-dashed border-border px-2 py-0.5 text-[11px] text-muted-foreground">
            mock
          </span>
        ) : null}
      </div>
      <p className="mt-3 text-[15px]">{result.reason}</p>

      {thinking ? (
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Button onClick={onStartRep} className="h-12 rounded-xl px-6 text-base sm:h-11">
            Start my rep <ArrowRight aria-hidden />
          </Button>
          <button
            type="button"
            onClick={onOverrideToMechanical}
            className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Actually, this is just busywork
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onOverrideToThinking}
          className="mt-3 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Actually, I want to think on this one
        </button>
      )}
    </div>
  );
}
