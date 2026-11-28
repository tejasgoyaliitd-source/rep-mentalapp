"use client";

import { Shield, Sparkles, Swords } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { IdeaCard } from "@/types/spar";

/** Stretch mode: each idea as a card with its steelman and its attack, plus a wild-idea slot. */
export function IdeaBoard({
  ideas,
  wildPrompt,
  aiIdeas,
  disabled,
  onWildIdea,
}: {
  ideas: IdeaCard[];
  wildPrompt: string | null;
  aiIdeas: string[];
  disabled: boolean;
  onWildIdea: (idea: string) => void;
}) {
  const [wild, setWild] = useState("");
  if (ideas.length === 0 && !wildPrompt) return null;

  return (
    <div className="space-y-3" aria-label="Your ideas, stress-tested">
      {ideas.map((card, i) => (
        <article key={`${card.idea}-${i}`} className="rounded-xl bg-surface p-4 ring-1 ring-border">
          <p className="flex gap-2 text-sm font-semibold">
            <span className="text-brand tabular-nums">{i + 1}.</span>
            {card.idea}
          </p>
          <div className="mt-3 space-y-2 text-sm">
            <p className="flex gap-2 rounded-lg border-l-2 border-success bg-success/10 px-3 py-2">
              <Shield className="mt-0.5 size-4 shrink-0 text-success" aria-label="Steelman" />
              <span>{card.steelman}</span>
            </p>
            <p className="flex gap-2 rounded-lg border-l-2 border-warning bg-warning/10 px-3 py-2">
              <Swords className="mt-0.5 size-4 shrink-0 text-warning" aria-label="Attack" />
              <span>{card.attack}</span>
            </p>
          </div>
        </article>
      ))}

      {aiIdeas.length ? (
        <article className="rounded-xl bg-muted/60 p-4 text-sm">
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Extra angles from AI (you earned these with 3+ of your own)
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {aiIdeas.map((idea) => (
              <li key={idea}>{idea}</li>
            ))}
          </ul>
        </article>
      ) : null}

      {wildPrompt ? (
        <form
          className="rounded-xl border border-dashed border-brand/40 bg-brand-soft/40 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!wild.trim()) return;
            onWildIdea(wild.trim());
            setWild("");
          }}
        >
          <p className="flex items-center gap-1.5 text-sm font-medium text-brand-soft-foreground">
            <Sparkles className="size-4" aria-hidden /> Wild idea slot
          </p>
          <p className="mt-1 text-sm">{wildPrompt}</p>
          <div className="mt-3 flex gap-2">
            <Input
              value={wild}
              onChange={(e) => setWild(e.target.value)}
              placeholder="Your wild one…"
              aria-label="Your wild idea"
              maxLength={300}
              className="h-11 bg-surface text-base md:text-sm"
            />
            <Button type="submit" disabled={disabled || !wild.trim()} className="h-11">
              Add
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
