"use client";

import { ArrowLeft, ArrowRight, Loader2, Send } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { MuscleBadge } from "@/components/shared/muscle-badge";
import { AttemptPanel } from "@/components/spar/attempt-panel";
import { HintLadder } from "@/components/spar/hint-ladder";
import { IdeaBoard } from "@/components/spar/idea-board";
import { SparChat } from "@/components/spar/spar-chat";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { track } from "@/lib/analytics";
import { isAbort, streamSpar } from "@/lib/api/client";
import { independenceFrom, MODE_COPY } from "@/lib/config/modes";
import { useRepository } from "@/lib/db/provider";
import type { Repository, TaskDetail } from "@/lib/db/repository";
import { cn } from "@/lib/utils";
import type { Attempt, HintRung, ScaffoldingLevel, SparTurn, Task } from "@/types";
import type { SparMode, SparPayload } from "@/types/spar";

type Load =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "ready"; detail: TaskDetail; scaffolding: ScaffoldingLevel };

export function SparScreen({ taskId }: { taskId: string }) {
  const { state } = useRepository();
  const repo = state.status === "ready" ? state.repo : null;
  const [load, setLoad] = useState<Load>({ status: "loading" });

  useEffect(() => {
    if (!repo) return;
    let cancelled = false;
    Promise.all([repo.getTaskDetail(taskId), repo.getCurrentUser()])
      .then(([detail, user]) => {
        if (cancelled) return;
        setLoad(
          detail
            ? { status: "ready", detail, scaffolding: user?.scaffolding_level ?? "guided" }
            : { status: "missing" },
        );
      })
      .catch(() => !cancelled && setLoad({ status: "missing" }));
    return () => {
      cancelled = true;
    };
  }, [repo, taskId]);

  if (!repo || load.status === "loading") {
    return <div className="mx-auto h-96 max-w-6xl animate-pulse rounded-xl bg-muted" />;
  }
  if (load.status === "missing") {
    return <Stuck title="Couldn't find this rep" href="/ask" cta="Start a new one" />;
  }
  const { task, attempts, sparTurns } = load.detail;
  if (task.type !== "thinking" || task.mode === "pass_through") {
    return (
      <Stuck
        title="Nothing to spar on here, this one went straight to AI."
        href="/ask"
        cta="New ask"
      />
    );
  }
  if (attempts.length === 0) {
    return (
      <Stuck
        title="Do your first thought before sparring."
        href={`/task/${task.id}/think`}
        cta="Write it"
      />
    );
  }

  return (
    <SparRoom
      key={task.id}
      repo={repo}
      task={task}
      mode={task.mode as SparMode}
      attempts={attempts}
      initialTurns={sparTurns}
      scaffolding={load.scaffolding}
    />
  );
}

function SparRoom({
  repo,
  task,
  mode,
  attempts,
  initialTurns,
  scaffolding,
}: {
  repo: Repository;
  task: Task;
  mode: SparMode;
  attempts: Attempt[];
  initialTurns: SparTurn[];
  scaffolding: ScaffoldingLevel;
}) {
  const router = useRouter();
  const first = attempts[0];
  const latest = attempts.at(-1) ?? first;

  const [draft, setDraft] = useState(latest.text);
  const [editing, setEditing] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [turns, setTurns] = useState<SparTurn[]>(initialTurns);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [tab, setTab] = useState<"take" | "spar">("spar");
  const [leaving, setLeaving] = useState(false);

  // A revision is a separate attempt, so the first thought stays untouched for "You vs AI".
  const revisionId = useRef<string | null>(attempts.length > 1 ? latest.id : null);
  const savedText = useRef(latest.text);
  const lastRequest = useRef<{ message: string | null; rung: HintRung | null } | null>(null);
  const abort = useRef<AbortController | null>(null);

  const aiTurns = turns.filter((t) => t.role === "ai");
  const usedRungs = aiTurns.map((t) => t.hint_rung).filter((r): r is HintRung => r !== null);
  const independence = independenceFrom(usedRungs);
  const latestPayload = (pick: (p: SparPayload) => boolean): SparPayload | null =>
    [...aiTurns].reverse().find((t) => t.payload && pick(t.payload))?.payload ?? null;
  const critic = latestPayload((p) => Boolean(p.weak_lines?.length));
  const board = latestPayload((p) => Boolean(p.ideas?.length || p.wild_prompt));
  const busy = pending !== null;

  // ── Draft autosave (debounced) ──
  async function saveDraft(): Promise<void> {
    const text = draft;
    if (!text.trim() || text === savedText.current) return;
    setSaveState("saving");
    try {
      if (revisionId.current) await repo.updateAttempt(revisionId.current, { text });
      else {
        revisionId.current = (
          await repo.addAttempt({
            task_id: task.id,
            text,
            confidence: first.confidence,
            depth_score: null,
            seconds_spent: 0,
          })
        ).id;
      }
      savedText.current = text;
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }
  const onDraftPause = useEffectEvent(() => void saveDraft());
  useEffect(() => {
    const id = setTimeout(onDraftPause, 1200);
    return () => clearTimeout(id);
  }, [draft]);

  // ── One spar turn ──
  async function send(message: string | null, rung: HintRung | null, retry = false) {
    if (busy) return;
    setError(null);
    lastRequest.current = { message, rung };
    let history = turns;

    if (message && !retry) {
      try {
        const userTurn = await repo.addSparTurn({
          task_id: task.id,
          role: "user",
          content: message,
          hint_rung: null,
          payload: null,
          guard: null,
        });
        history = turns;
        setTurns((t) => [...t, userTurn]);
      } catch {
        setError("Couldn't save your message. Try again?");
        return;
      }
    } else if (message && retry) {
      history = turns.slice(0, -1); // the user turn is already saved
    }

    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setPending("");
    try {
      const final = await streamSpar(
        {
          taskId: task.id,
          mode,
          ask: task.raw_ask,
          firstAttempt: first.text,
          currentDraft: draft,
          history: history.map((t) => ({ role: t.role, content: t.content })),
          message,
          rung,
          scaffolding,
        },
        (soFar) => setPending(soFar),
        controller.signal,
      );
      const { message: content, ...payload } = final.response;
      const aiTurn = await repo.addSparTurn({
        task_id: task.id,
        role: "ai",
        content,
        hint_rung: rung,
        payload,
        guard: final.guard,
      });
      setTurns((t) => [...t, aiTurn]);
      setPending(null);
      if (rung)
        track("hint_rung_used", { taskId: task.id, mode, rung, guard: final.guard.outcome });
    } catch (e) {
      if (isAbort(e)) return;
      setPending(null);
      setError(
        e instanceof Error && e.message.includes("slow down")
          ? e.message
          : "Your sparring partner went quiet for a sec.",
      );
    }
  }

  // AI goes first when the room is fresh.
  const onOpen = useEffectEvent(() => void send(null, null));
  useEffect(() => {
    if (initialTurns.some((t) => t.role === "ai")) return;
    // Timer (not a direct call) so a dev double-mount cancels the first one: exactly one opener.
    const id = setTimeout(onOpen, 0);
    return () => clearTimeout(id);
  }, [initialTurns]);

  useEffect(() => () => abort.current?.abort(), []);

  function submitChat() {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    void send(text, null);
  }

  async function finish() {
    if (leaving) return;
    setLeaving(true);
    abort.current?.abort();
    await saveDraft();
    if (task.status === "first_thought" || task.status === "sparring") {
      await repo.updateTask(task.id, { status: "comparing" }).catch(() => undefined);
    }
    track("spar_done", { taskId: task.id, mode, independence, turns: turns.length });
    router.push(`/task/${task.id}/compare`);
  }

  const copy = MODE_COPY[mode];

  return (
    <div className="mx-auto max-w-6xl">
      {/* ── Header ── */}
      <div className="flex flex-wrap items-start justify-between gap-3 md:gap-4">
        <div className="min-w-0">
          <Link
            href="/ask"
            className="hidden items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground md:inline-flex"
          >
            <ArrowLeft className="size-4" aria-hidden /> New ask
          </Link>
          <div className="flex flex-wrap items-center gap-2 md:mt-3">
            <span className="rounded-full bg-brand px-3 py-1 text-sm font-medium text-brand-foreground">
              {copy.label}
            </span>
            {task.muscle ? <MuscleBadge muscle={task.muscle} /> : null}
            <span
              className={cn(
                "rounded-full px-3 py-1 text-sm font-medium tabular-nums ring-1",
                independence >= 70
                  ? "bg-surface text-foreground ring-border"
                  : "bg-warning/10 text-foreground ring-warning/40",
              )}
              title="Starts at 100. Every hint rung costs a little."
            >
              Independence {independence}
            </span>
          </div>
          <p className="mt-2 line-clamp-2 text-xs text-muted-foreground md:text-sm">
            {copy.explainer}
          </p>
        </div>
        <Button
          onClick={() => void finish()}
          disabled={leaving}
          className="h-10 w-full rounded-xl px-5 sm:w-auto md:h-11"
        >
          {leaving ? <Loader2 className="animate-spin" aria-hidden /> : null}
          I&apos;m done sparring <ArrowRight aria-hidden />
        </Button>
      </div>

      <div className="mt-3 line-clamp-2 rounded-xl bg-muted/70 px-4 py-2.5 text-sm text-foreground/80 md:mt-4 md:line-clamp-none md:py-3">
        <span className="text-xs font-medium text-muted-foreground">You asked · </span>
        {task.raw_ask}
      </div>

      {/* ── Mobile tabs ── */}
      <div className="mt-4 grid grid-cols-2 rounded-xl bg-muted p-1 lg:hidden" role="tablist">
        {(["take", "spar"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              "h-10 rounded-lg text-sm font-medium transition-colors",
              tab === t ? "bg-surface text-foreground shadow-card" : "text-muted-foreground",
            )}
          >
            {t === "take" ? "Your take" : "Spar"}
          </button>
        ))}
      </div>

      {/* ── Split view ── */}
      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <div className={cn(tab === "take" ? "block" : "hidden", "lg:sticky lg:top-20 lg:block")}>
          <AttemptPanel
            text={draft}
            onChange={setDraft}
            quotes={mode === "critic" ? (critic?.weak_lines ?? []) : []}
            editing={editing}
            onEditingChange={(v) => {
              setEditing(v);
              if (!v) void saveDraft();
            }}
            saveState={saveState}
            confidence={first.confidence}
          />
        </div>

        <section
          aria-label="Spar"
          className={cn(
            tab === "spar" ? "flex" : "hidden",
            "flex-col gap-4 rounded-xl bg-muted/40 p-4 ring-1 ring-border lg:flex",
          )}
        >
          {mode === "stretch" && board ? (
            <IdeaBoard
              ideas={board.ideas ?? []}
              wildPrompt={board.wild_prompt ?? null}
              aiIdeas={board.ai_ideas ?? []}
              disabled={busy}
              onWildIdea={(idea) => void send(`Wild idea: ${idea}`, null)}
            />
          ) : null}

          <div className="max-h-[60vh] min-h-48 overflow-y-auto pr-1 lg:max-h-[55vh]">
            <SparChat
              turns={turns}
              mode={mode}
              pending={pending}
              error={error}
              onRetry={() => {
                const r = lastRequest.current;
                if (r) void send(r.message, r.rung, true);
              }}
            />
          </div>

          <div className="space-y-3 border-t border-border pt-3">
            <HintLadder used={usedRungs} disabled={busy} onTake={(rung) => void send(null, rung)} />
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                submitChat();
              }}
            >
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    submitChat();
                  }
                }}
                placeholder="Push back, answer, or add detail…"
                aria-label="Reply to your sparring partner"
                rows={1}
                maxLength={2000}
                className="max-h-36 min-h-11 bg-surface px-3 py-2.5 text-base md:text-sm"
              />
              <Button
                type="submit"
                disabled={!input.trim() || busy}
                className="h-11 w-11 shrink-0 rounded-lg p-0"
                aria-label="Send"
              >
                {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
              </Button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}

function Stuck({ title, href, cta }: { title: string; href: string; cta: string }) {
  return (
    <div className="mx-auto mt-10 max-w-md rounded-xl bg-surface p-8 text-center shadow-card ring-1 ring-border">
      <p className="font-semibold">{title}</p>
      <Button asChild className="mt-5 h-11 rounded-xl">
        <Link href={href}>{cta}</Link>
      </Button>
    </div>
  );
}
