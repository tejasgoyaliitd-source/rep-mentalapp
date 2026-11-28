"use client";

import { Check, Lock } from "lucide-react";

import { RUNGS } from "@/lib/config/modes";
import { cn } from "@/lib/utils";
import type { HintRung } from "@/types";

/** Four rungs, climbed in order. Each shows its cost before you click. */
export function HintLadder({
  used,
  disabled,
  onTake,
}: {
  used: HintRung[];
  disabled: boolean;
  onTake: (rung: HintRung) => void;
}) {
  const next = RUNGS.find((r) => !used.includes(r.rung))?.rung ?? null;

  return (
    <div role="group" aria-label="Hint ladder" className="grid grid-cols-4 gap-1.5">
      {RUNGS.map(({ rung, label, cost }) => {
        const taken = used.includes(rung);
        const isNext = rung === next;
        return (
          <button
            key={rung}
            type="button"
            disabled={!isNext || disabled}
            onClick={() => onTake(rung)}
            title={
              taken
                ? `${label} used`
                : isNext
                  ? `${label}: costs ${cost} independence`
                  : "Take the rungs in order"
            }
            className={cn(
              "flex min-h-12 flex-col items-center justify-center rounded-lg border px-1 py-1.5 text-center text-xs leading-tight transition-colors",
              taken && "border-transparent bg-muted text-muted-foreground",
              isNext &&
                !disabled &&
                "border-brand/40 bg-surface text-foreground hover:border-brand hover:bg-brand-soft",
              !taken && !isNext && "border-dashed border-border text-muted-foreground/70",
              disabled && isNext && "opacity-60",
            )}
          >
            <span className="flex items-center gap-1 font-medium">
              {taken ? <Check className="size-3" aria-hidden /> : null}
              {!taken && !isNext ? <Lock className="size-3" aria-hidden /> : null}
              {label}
            </span>
            <span className={cn("tabular-nums", isNext && "text-warning")}>-{cost}</span>
          </button>
        );
      })}
    </div>
  );
}
