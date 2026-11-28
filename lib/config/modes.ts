import { independence, SCORING } from "@/lib/scoring";
import type { HintRung } from "@/types";
import type { SparMode } from "@/types/spar";

/** What the spar AI will and won't do, shown under the mode badge. */
export const MODE_COPY: Record<SparMode, { label: string; explainer: string }> = {
  critic: {
    label: "Critic mode",
    explainer: "Quotes your weakest lines and asks why. Won't rewrite a single word.",
  },
  socratic: {
    label: "Socratic mode",
    explainer: "Plays a confused junior you have to teach. No answers before your second try.",
  },
  stretch: {
    label: "Stretch mode",
    explainer:
      "Steelmans and attacks each idea, then asks for a wild one. No ideas of its own until you have 3.",
  },
  hint_ladder: {
    label: "Hint ladder",
    explainer: "Helps only at the rung you pick. Each rung costs independence.",
  },
};

/** The ladder, in order. Must be climbed one rung at a time. */
export const RUNGS: Array<{ rung: HintRung; label: string; cost: number }> = [
  { rung: "nudge", label: "Nudge", cost: SCORING.hintCosts.nudge },
  { rung: "hint", label: "Hint", cost: SCORING.hintCosts.hint },
  { rung: "worked", label: "Worked step", cost: SCORING.hintCosts.worked },
  { rung: "reveal", label: "Reveal", cost: SCORING.hintCosts.reveal },
];

export const RUNG_COST: Record<HintRung, number> = SCORING.hintCosts;

/** Independence for a task (scoring engine is the single source of truth). */
export function independenceFrom(rungs: Array<HintRung | null>): number {
  return independence(rungs);
}
