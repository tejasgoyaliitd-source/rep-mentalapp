import { weekStart } from "@/lib/scoring/time";
import type { Muscle } from "@/types";

export interface UnpluggedPrompt {
  id: string;
  muscle: Muscle;
  text: string;
}

/** Short, unassisted 5-minute challenges. One per week, rotating. */
export const UNPLUGGED_PROMPTS: UnpluggedPrompt[] = [
  {
    id: "up-mess-food-waste",
    muscle: "problem_solving",
    text: "List 3 ways your hostel mess could cut food waste, then pick one and say how you'd know it worked.",
  },
  {
    id: "up-vaccine-efficacy",
    muscle: "understanding",
    text: "Explain why a vaccine with 95% efficacy doesn't mean 5% of vaccinated people get sick.",
  },
  {
    id: "up-placement-offer-cap",
    muscle: "judgment",
    text: "Should students who already hold an offer be allowed to sit for unlimited companies? Take a side and defend it.",
  },
  {
    id: "up-upi-grandparents",
    muscle: "communication",
    text: "Write how you'd explain UPI to your grandparents, in a way they'd actually trust it.",
  },
  {
    id: "up-campus-app",
    muscle: "ideation",
    text: "Come up with 3 app ideas that would fix something annoying on your campus. Circle the one you'd build first.",
  },
  {
    id: "up-cv-proudest",
    muscle: "writing",
    text: "Write the one CV bullet you're proudest of, from scratch, with a number in it.",
  },
  {
    id: "up-compound-interest",
    muscle: "understanding",
    text: "Explain compound interest to a 14-year-old using an example with real numbers.",
  },
  {
    id: "up-chai-stalls",
    muscle: "problem_solving",
    text: "Estimate how many chai stalls there are in your city. Show each step of your guess.",
  },
  {
    id: "up-group-project",
    muscle: "communication",
    text: "Your group-project teammate hasn't replied in 4 days. Write the message you'd send.",
  },
  {
    id: "up-gap-year",
    muscle: "judgment",
    text: "A friend asks whether to take a gap year to prepare for the CAT. What do you ask them before you answer, and why?",
  },
  {
    id: "up-library-hours",
    muscle: "ideation",
    text: "The library is packed during exams and empty otherwise. Give 3 ideas to fix that without building anything new.",
  },
  {
    id: "up-sop-hook",
    muscle: "writing",
    text: "Write the first two lines of an SOP that only you could have written.",
  },
  {
    id: "up-correlation",
    muscle: "understanding",
    text: "Explain the difference between correlation and causation with an example from college life.",
  },
  {
    id: "up-two-jugs",
    muscle: "problem_solving",
    text: "You have a 3-litre and a 5-litre jug and a tap. How do you measure exactly 4 litres? Explain each step.",
  },
  {
    id: "up-feedback-senior",
    muscle: "communication",
    text: "Write how you'd tell a senior, politely, that their slide deck has a mistake before a big presentation.",
  },
  {
    id: "up-ai-news",
    muscle: "judgment",
    text: "A viral post says 'AI will replace all product managers by 2028'. How would you decide whether to believe it?",
  },
  {
    id: "up-fest-sponsor",
    muscle: "ideation",
    text: "Your college fest lost its main sponsor. List 3 ways to cover the gap and pick the most realistic.",
  },
  {
    id: "up-explain-project",
    muscle: "writing",
    text: "Describe your favourite project in 3 sentences: what it was, what you did, what changed.",
  },
  {
    id: "up-elasticity",
    muscle: "understanding",
    text: "Explain why a price hike on petrol barely changes how much people buy, but a price hike on one brand of chips does.",
  },
  {
    id: "up-prioritise-week",
    muscle: "judgment",
    text: "You have an exam, an interview and a fest deadline in the same week. How do you decide what gets your time?",
  },
];

/** Weeks since 2026-01-05 (a Monday) → rotate through the bank. */
const EPOCH = new Date("2026-01-05T00:00:00");

export function promptForWeek(now: Date): UnpluggedPrompt {
  const weeks = Math.floor(
    (weekStart(now).getTime() - weekStart(EPOCH).getTime()) / (7 * 86_400_000),
  );
  const n = UNPLUGGED_PROMPTS.length;
  return UNPLUGGED_PROMPTS[((weeks % n) + n) % n];
}

export function promptById(id: string): UnpluggedPrompt | undefined {
  return UNPLUGGED_PROMPTS.find((p) => p.id === id);
}

export const UNPLUGGED_SECONDS = 5 * 60;
