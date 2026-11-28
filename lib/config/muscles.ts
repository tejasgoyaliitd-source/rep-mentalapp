import type { Muscle } from "@/types";

/** Display copy for each muscle. Keys are the `muscle` enum values. */
export const MUSCLE_COPY: Record<Muscle, { name: string; blurb: string }> = {
  writing: { name: "Writing", blurb: "CV bullets, SOPs, reports: your words, your voice." },
  ideation: { name: "Ideation", blurb: "Coming up with options before asking for them." },
  understanding: { name: "Understanding", blurb: "Explaining a concept in your own words first." },
  problem_solving: {
    name: "Problem solving",
    blurb: "Working the first step yourself, even if it's wrong.",
  },
  communication: { name: "Communication", blurb: "Emails, DMs and pitches that sound like you." },
  judgment: { name: "Judgment", blurb: "Checking AI's answer instead of just trusting it." },
};

/** One-click prompt for each muscle (home → /ask?q=…). */
export const SUGGESTED_ASK: Record<Muscle, string> = {
  writing: "write a cv bullet for my best project",
  ideation: "give me ideas for my final year project",
  understanding: "explain a concept from this week's lectures that I keep mixing up",
  problem_solving: "a probability question from a placement aptitude test",
  communication: "write a message to my professor asking for a deadline extension",
  judgment: "should I take the internship offer I have or wait for placements?",
};
