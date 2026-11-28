"use client";

import { Loader2, ShieldCheck } from "lucide-react";
import { useEffect, useRef } from "react";

import { RUNG_COST, RUNGS } from "@/lib/config/modes";
import { cn } from "@/lib/utils";
import type { SparTurn } from "@/types";
import type { SparMode } from "@/types/spar";

const SCORE_LABELS = ["clarity", "specificity", "impact", "voice"] as const;

function RungChip({ rung }: { rung: NonNullable<SparTurn["hint_rung"]> }) {
  const label = RUNGS.find((r) => r.rung === rung)?.label ?? rung;
  return (
    <span className="mb-2 inline-flex rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-medium text-foreground">
      {label} · -{RUNG_COST[rung]} independence
    </span>
  );
}

function GuardNote({ outcome }: { outcome: "clean" | "regenerated" | "sanitized" }) {
  if (outcome === "clean") return null;
  return (
    <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
      <ShieldCheck className="size-3.5 text-brand" aria-hidden />
      {outcome === "regenerated"
        ? "Coach caught itself doing your work and redid this reply."
        : "Coach trimmed a line that did your work for you."}
    </p>
  );
}

function AiTurn({ turn, mode }: { turn: SparTurn; mode: SparMode }) {
  const p = turn.payload;
  return (
    <div className="max-w-[92%] rounded-2xl rounded-tl-sm bg-surface px-4 py-3 text-[15px] leading-relaxed ring-1 ring-border">
      {turn.hint_rung ? <RungChip rung={turn.hint_rung} /> : null}
      <p className="whitespace-pre-wrap">{turn.content}</p>

      {mode === "critic" && p?.weak_lines?.length ? (
        <ol className="mt-3 space-y-2 text-sm">
          {p.weak_lines.map((w, i) => (
            <li key={i} className="rounded-lg bg-warning/10 px-3 py-2">
              <p className="text-foreground/80">
                <span className="mr-1 font-semibold text-warning">{i + 1}</span>“{w.quote}”
              </p>
              <p className="mt-1 font-medium">{w.why}</p>
            </li>
          ))}
        </ol>
      ) : null}

      {mode === "critic" && p?.scores ? (
        <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Draft scores out of 5">
          {SCORE_LABELS.map((k) => (
            <span key={k} className="rounded-full bg-muted px-2.5 py-1 text-xs capitalize">
              {k} <span className="font-semibold tabular-nums">{p.scores?.[k]}/5</span>
            </span>
          ))}
        </div>
      ) : null}

      {turn.guard ? <GuardNote outcome={turn.guard.outcome} /> : null}
    </div>
  );
}

export function SparChat({
  turns,
  mode,
  pending,
  error,
  onRetry,
}: {
  turns: SparTurn[];
  mode: SparMode;
  pending: string | null;
  error: string | null;
  onRetry: () => void;
}) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [turns.length, pending]);

  return (
    <div className="space-y-3" aria-live="polite">
      {turns.map((t) =>
        t.role === "user" ? (
          <div key={t.id} className="flex justify-end">
            <p className="max-w-[85%] rounded-2xl rounded-tr-sm bg-brand px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-brand-foreground">
              {t.content}
            </p>
          </div>
        ) : (
          <AiTurn key={t.id} turn={t} mode={mode} />
        ),
      )}

      {pending !== null ? (
        <div className="max-w-[92%] rounded-2xl rounded-tl-sm bg-surface px-4 py-3 text-[15px] leading-relaxed ring-1 ring-border">
          {pending ? (
            <p className="whitespace-pre-wrap">{pending}</p>
          ) : (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-brand" aria-hidden />
              Reading your take and lining up a punch…
            </p>
          )}
        </div>
      ) : null}

      {error ? (
        <div className={cn("rounded-xl bg-surface p-4 text-sm ring-1 ring-border")} role="alert">
          <p className="font-medium">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 text-sm font-medium text-brand underline-offset-4 hover:underline"
          >
            Try again
          </button>
        </div>
      ) : null}
      <div ref={end} />
    </div>
  );
}
