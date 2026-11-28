"use client";

import { Check, Copy, RotateCcw, Sparkles } from "lucide-react";
import { useState } from "react";
import dynamic from "next/dynamic";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Markdown + GFM tables load only when an answer is actually shown. */
const Markdown = dynamic(() => import("./markdown"), {
  ssr: false,
  loading: () => <p className="animate-pulse text-sm text-muted-foreground">Writing…</p>,
});

export type AnswerState =
  | { status: "idle" }
  | { status: "streaming"; text: string }
  | { status: "done"; text: string; mock: boolean }
  | { status: "error"; message: string };

/** Streams in the AI's answer. Used by the mechanical path and "I'm in a hurry". */
export function AiAnswer({ state, onRetry }: { state: AnswerState; onRetry?: () => void }) {
  const [copied, setCopied] = useState(false);
  if (state.status === "idle") return null;

  if (state.status === "error") {
    return (
      <div className="rounded-xl border border-border bg-surface p-5 text-sm" role="alert">
        <p className="font-medium">AI&apos;s having a moment.</p>
        <p className="mt-1 text-muted-foreground">{state.message}</p>
        {onRetry ? (
          <Button variant="outline" className="mt-4" onClick={onRetry}>
            <RotateCcw aria-hidden /> Try again
          </Button>
        ) : null}
      </div>
    );
  }

  const text = state.text;
  const streaming = state.status === "streaming";

  return (
    <div
      className="rounded-xl bg-surface p-5 shadow-card ring-1 ring-border md:p-6"
      aria-live="polite"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-brand uppercase">
          <Sparkles className="size-3.5" aria-hidden /> AI answer
        </p>
        {!streaming ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              void navigator.clipboard?.writeText(text).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              });
            }}
          >
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copied ? "Copied" : "Copy"}
          </Button>
        ) : null}
      </div>

      {text ? (
        <div
          className={cn(
            "space-y-3 text-[15px] leading-relaxed [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_em]:text-muted-foreground [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-semibold [&_table]:w-full [&_table]:text-sm [&_td]:border-t [&_td]:border-border [&_td]:px-3 [&_td]:py-2 [&_th]:bg-muted [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-medium [&_ul]:list-disc [&_ul]:pl-5",
            "[&_table]:block [&_table]:overflow-x-auto md:[&_table]:table",
          )}
        >
          <Markdown text={text} />
        </div>
      ) : (
        <p className="animate-pulse text-sm text-muted-foreground">Writing…</p>
      )}
    </div>
  );
}
