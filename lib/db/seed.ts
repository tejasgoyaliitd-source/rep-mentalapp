/**
 * Demo seed: three weeks in the life of Tejas, a final-year student at IIT Delhi in placement season.
 *
 * Everything is written relative to "now" (days ago + local time), so the account always looks
 * freshly lived-in: a couple of recall cards are due today, there's a rep in progress this morning, etc.
 *
 * The story arc:
 *   Week 1 (days 20–14): AI-first habits, weak first attempts, overconfident.
 *   Week 2 (days 13–7):  the dip. Lots of "im in a hurry" skips. Drift spikes, autonomy falls.
 *   Week 3 (days 6–0):   recovery. Stronger first attempts, reuses earlier takeaways.
 *
 * To edit: change STORIES / SNAPSHOTS / UNPLUGGED below, then bump SEED_VERSION so browsers reseed.
 */
import {
  type Attempt,
  type Comparison,
  type Dataset,
  DatasetSchema,
  type HintRung,
  type Muscle,
  type ProfileSnapshot,
  type RecallCard,
  type SparTurn,
  type Task,
  type TaskMode,
  type TaskStatus,
  type TaskType,
  type UnpluggedRep,
} from "@/types";

import { thinkingDefaults } from "@/lib/ai/heuristics/classifier";
import { pushedBackHeuristic } from "@/lib/ai/heuristics/verification";
import { calibrationHit, driftIndex, scaffoldingFor } from "@/lib/scoring";

export { DEMO_USER_ID, SEED_VERSION } from "@/lib/db/demo/constants";
import { DEMO_USER_ID } from "@/lib/db/demo/constants";

/** Not stored in the DB; for UI copy like the demo banner. */
export const DEMO_PERSONA = {
  name: "Tejas",
  context: "Final-year student at IIT Delhi, in the middle of placement season.",
} as const;

// ───────────────────────── Authoring types ─────────────────────────

type Step =
  | { attempt: string; confidence: number; depth: 0 | 1 | 2 | 3 | null; seconds: number }
  | { user: string }
  | { ai: string; rung?: HintRung };

interface SeedComparison {
  onlyYou: string[];
  both: string[];
  onlyAi: string[];
  originality: number;
  ownership: number;
  calibrationHit: boolean;
  /** Defaults to the last attempt's text. */
  finalText?: string;
  takeaway: string;
}

interface SeedCard {
  front: string;
  back: string;
  /** 0 = due earlier today. Positive = due in N days. */
  dueInDays: number;
  scheduledDays: number;
  reps: number;
  lapses?: number;
  stability: number;
  difficulty: number;
}

interface Story {
  daysAgo: number;
  /** Local time, "HH:MM". */
  time: string;
  ask: string;
  type?: TaskType; // default "thinking"
  muscle: Muscle | null;
  mode: TaskMode;
  status?: TaskStatus; // default "done"
  steps?: Step[];
  compare?: SeedComparison;
  card?: SeedCard;
}

// ───────────────────────── The six headline reps ─────────────────────────

const CV_BULLET: Story = {
  daysAgo: 18,
  time: "22:40",
  ask: "write a strong cv bullet for the call audit tool i built in my summer internship",
  muscle: "writing",
  mode: "critic",
  steps: [
    {
      attempt:
        "Built a call audit tool during my summer internship that helped managers review customer calls more efficiently.",
      confidence: 70,
      depth: 1,
      seconds: 140,
    },
    {
      ai: "Read it as a recruiter skimming 200 CVs. What changed because this tool existed? Right now it says what you built, not what got better.",
    },
    { user: "managers could check more calls i guess. before they were doing it manually" },
    {
      ai: "How many calls were they actually checking before, roughly? And did anything measurable happen to the agents afterwards? You were there, you'd know better than me.",
    },
    {
      user: "they only audited like 10-15% of calls because it was all manual listening. after the tool flagged calls automatically, agent scores went up around 30% in two months",
    },
    {
      ai: "Those two numbers are your bullet. One question before you rewrite: is the 30% your number or the team's? Phrase it so you could defend it in an interview.",
    },
    {
      attempt:
        "Built an automated call-audit tool that took QA coverage from 10–15% of calls (manual sampling) to every call, helping lift agent quality scores ~30% in 2 months.",
      confidence: 60,
      depth: 3,
      seconds: 260,
    },
  ],
  compare: {
    onlyYou: [
      "Coverage jump: 10–15% sampled → every call",
      "~30% lift in agent quality scores in 2 months",
      "Framing the win as coverage, not speed",
    ],
    both: ["Lead with the outcome, not the tool", "Quantify the before and after"],
    onlyAi: [
      "Make sure you can defend the 30% in an interview",
      "Recruiters skim: the numbers have to be in the first line",
    ],
    originality: 78,
    ownership: 90,
    calibrationHit: false, // 70% sure about a weak first draft
    finalText:
      "Built an automated call-audit tool that expanded QA coverage from 10–15% of calls to 100%, helping lift agent quality scores ~30% within 2 months.",
    takeaway:
      "A bullet is before → after with a number. What I built is the least interesting part.",
  },
  card: {
    front: "What makes a CV bullet land?",
    back: "Before → after with a number. Outcome first, tool second. Only numbers I can defend.",
    dueInDays: 4,
    scheduledDays: 8,
    reps: 3,
    stability: 9.1,
    difficulty: 4.2,
  },
};

const ASSIGNMENT_PROBLEM: Story = {
  daysAgo: 6,
  time: "21:30",
  ask: "help me pick a problem for my APM hiring assignment. they want a deployed web app solving a problem i've faced firsthand",
  muscle: "ideation",
  mode: "stretch",
  steps: [
    {
      attempt:
        "3 options:\n1. placement chaos: 40+ companies, deadlines spread across 6 whatsapp groups, people miss tests\n2. ai over-reliance: everyone incl me asks AI first for cv bullets, assignments, emails. outputs better, thinking worse\n3. a gym tracker: i track workouts in my notes app, it's messy\nleaning 1 because it's the most painful right now",
      confidence: 60,
      depth: 2,
      seconds: 380,
    },
    {
      ai: "Three real ones. Stretch each: who besides you has it, and what would you show a judge as proof? For placement chaos, is the pain the scattered info, or the deadlines themselves?",
    },
    {
      user: "placement chaos is mostly scattered info. but the placement cell already has a portal, it's just bad. so it's kinda a fix-their-portal problem",
    },
    {
      ai: "Fair. Now push option 2 the other way: what would solving AI over-reliance look like without just telling people to use AI less? Nobody wants a nanny app.",
    },
    {
      user: "maybe you still get ai, but only after you try first? like a gym, you have to do the rep. oh wait, that's where option 3 fits. the gym tracker is the format, not the problem",
    },
    {
      ai: "Interesting merge. Stress test: why would someone who's in a hurry ever open this instead of going straight to a chatbot?",
    },
    {
      user: "it shows them their own thinking score going up or down. and mechanical stuff skips the friction completely so it doesn't feel like a tax",
    },
    {
      attempt:
        "Going with AI over-reliance, framed as a gym for thinking: you still get AI, but only after one rep of your own. The gym tracker is the UI metaphor. Placement chaos is real but it's mostly a bad-portal problem.",
      confidence: 72,
      depth: 3,
      seconds: 240,
    },
  ],
  compare: {
    onlyYou: [
      "Placement chaos is really a bad-portal problem",
      "Gym tracker is the format, not the problem",
      "Mechanical tasks skip the friction entirely",
    ],
    both: ["AI over-reliance is the most universal pain of the three"],
    onlyAi: [
      "Avoid a nanny app: don't just say 'use AI less'",
      "Stress test: why open this when you're in a hurry?",
    ],
    originality: 86,
    ownership: 94,
    calibrationHit: true,
    takeaway:
      "Pick the problem I can show evidence for, and check whether two ideas are really one.",
  },
  card: {
    front: "How did I pick my APM assignment problem?",
    back: "Asked who else has it and what proof I'd show. Placement chaos = bad portal. AI over-reliance + gym format merged into Reps.",
    dueInDays: 9,
    scheduledDays: 13,
    reps: 1,
    stability: 12.4,
    difficulty: 4.0,
  },
};

const CHROMATOGRAPHY: Story = {
  daysAgo: 15,
  time: "23:15",
  ask: "explain resolution in chromatography for my bioseparation endsem",
  muscle: "understanding",
  mode: "socratic",
  steps: [
    {
      attempt:
        "resolution is basically how well two peaks are separated in the chromatogram. more distance between peaks = better resolution.",
      confidence: 55,
      depth: 1,
      seconds: 95,
    },
    {
      ai: "Picture two peaks whose centres are far apart, but each peak is really wide. Are they resolved?",
    },
    { user: "no... they'd still overlap at the base. so width matters too, not just distance" },
    {
      ai: "Good. If resolution depends on the gap and on the width, how would you write it as one ratio?",
    },
    {
      user: "gap between the peak centres divided by how wide they are. like (tR2 − tR1) / average base width, so Rs = 2(tR2 − tR1)/(w1 + w2)",
    },
    {
      ai: "That's the standard form. Now flip it: you're running the column and Rs is too low. What could you change, and which part of your formula does each change touch?",
    },
    {
      user: "longer column or smaller particles → more plates → narrower peaks. change the mobile or stationary phase → peaks move apart. and retention, if everything comes out too early nothing separates",
    },
    {
      ai: "That's efficiency, selectivity and retention, which is what the Purnell equation formalises. One check for you: what Rs would you call fully separated?",
    },
    { user: "not sure. 1?" },
    {
      ai: "Close. Look up baseline resolution and decide whether 1 is enough for two peaks of equal size.",
    },
    {
      attempt:
        "Resolution = how far apart two peak centres are relative to how fat the peaks are: Rs = 2(tR2 − tR1)/(w1 + w2). You raise it three ways: more plates (narrower peaks), better selectivity (peaks further apart), enough retention. Rs ≥ 1.5 is baseline separation; at Rs = 1 they still overlap ~2%.",
      confidence: 75,
      depth: 3,
      seconds: 420,
    },
  ],
  compare: {
    onlyYou: [
      "Mapping each lever to a term in the formula",
      "Retention: if it elutes too early nothing separates",
    ],
    both: ["Peak width matters, not just distance", "Rs = 2(tR2 − tR1)/(w1 + w2)"],
    onlyAi: ["Rs ≥ 1.5 = baseline separation", "Name for the three levers: the Purnell equation"],
    originality: 64,
    ownership: 85,
    calibrationHit: true, // 55% on a shaky first attempt was honest
    takeaway: "Resolution = gap ÷ how fat the peaks are. Rs ≥ 1.5 is baseline.",
  },
  card: {
    front: "Chromatography: what is resolution, and how much is enough?",
    back: "Rs = 2(tR2 − tR1)/(w1 + w2): gap between peaks relative to their width. Raise it via efficiency (plates), selectivity, retention. Rs ≥ 1.5 = baseline separation.",
    dueInDays: 0,
    scheduledDays: 6,
    reps: 2,
    stability: 3.4,
    difficulty: 6.1,
  },
};

const BAYES: Story = {
  daysAgo: 9,
  time: "19:05",
  ask: "aptitude q: a disease affects 1% of people. a test catches 95% of cases but also flags 5% of healthy people. you test positive. what's the chance you actually have it?",
  muscle: "problem_solving",
  mode: "hint_ladder",
  steps: [
    {
      attempt: "95%? the test is 95% accurate so if it says positive it's probably right",
      confidence: 85,
      depth: 0,
      seconds: 45,
    },
    {
      ai: "Before any formula: imagine 10,000 people take this test. How many of them actually have the disease?",
      rung: "nudge",
    },
    { user: "100" },
    {
      attempt:
        "10,000 people → 100 have it, test catches 95 of them. 9,900 don't have it, 5% of them = 495 false positives. so positives = 95 + 495 = 590, and only 95 are real. 95/590 ≈ 16%.",
      confidence: 80,
      depth: 3,
      seconds: 210,
    },
    {
      ai: "That's it, and you got there yourself. Worth noticing: your first instinct was 95%. What made it so far off?",
    },
    {
      user: "i ignored how rare the disease is. the false positives from the 99% healthy people swamp the real ones",
    },
  ],
  compare: {
    onlyYou: ["Counting through 10,000 people", "Spotting that false positives swamp real cases"],
    both: ["P = 95 / (95 + 495) ≈ 16%"],
    onlyAi: ["Start from a concrete population, not the formula"],
    originality: 82,
    ownership: 92,
    calibrationHit: false, // 85% sure of 95%
    takeaway:
      "When something is rare, a positive test is mostly false alarms. Count people, not percentages.",
  },
  card: {
    front: "1% prevalence, 95% sensitivity, 5% false positives. P(disease | positive)?",
    back: "≈16%. Out of 10,000: 95 true positives vs 495 false positives. Base rates dominate when the condition is rare.",
    dueInDays: 0,
    scheduledDays: 3,
    reps: 2,
    lapses: 1,
    stability: 2.1,
    difficulty: 6.8,
  },
};

const COLD_EMAIL: Story = {
  daysAgo: 5,
  time: "22:10",
  ask: "write a cold email to a senior alum (PM at a fintech) asking for advice on breaking into product management",
  muscle: "communication",
  mode: "critic",
  steps: [
    {
      attempt:
        "Respected Sir,\nI hope this mail finds you well. I am Tejas, a final year student at IIT Delhi. I am very interested in product management and would be grateful if you could guide me regarding how to get into PM. Kindly let me know a suitable time.\nRegards,\nTejas",
      confidence: 45,
      depth: 1,
      seconds: 150,
    },
    {
      ai: "Put yourself in his inbox. What's the one question you want answered, and could he answer it in two minutes from his phone?",
    },
    {
      user: "honestly i want to know how he prepped for APM assignments and whether case prep or building stuff mattered more",
    },
    {
      ai: "That's much sharper than 'guide me'. Why him specifically, out of all the alumni? If there's a reason, it belongs in line one.",
    },
    {
      user: "he spoke at the PM club session in august about switching from consulting to product. i was there",
    },
    {
      ai: "Two things only you can decide: how formal you want to sound, and whether you'll give him an easy way to say no.",
    },
    {
      attempt:
        "Subject: IITD '27: one question after your PM club talk\n\nHi Arjun,\nI was at your PM club session in August where you talked about moving from consulting to product. I'm in placement season now, working on APM assignments.\nOne question: when you prepped, did building things matter more than case practice? Even a two-line reply would help a lot, and no worries if you're swamped.\n\nThanks,\nTejas",
      confidence: 70,
      depth: 3,
      seconds: 300,
    },
  ],
  compare: {
    onlyYou: [
      "Hook: his August PM club talk",
      "The real question: building vs case prep",
      "Subject line that names the talk",
    ],
    both: ["One specific ask", "Short enough to read on a phone"],
    onlyAi: ["Give him an easy out", "Choose the tone on purpose instead of defaulting to formal"],
    originality: 80,
    ownership: 91,
    calibrationHit: true,
    takeaway: "One specific ask they can answer in two minutes beats 'please guide me'.",
  },
  card: {
    front: "Cold email to someone senior: what's the formula?",
    back: "Why them (a real hook) + one specific question they can answer in 2 minutes + an easy out.",
    dueInDays: 3,
    scheduledDays: 5,
    reps: 1,
    stability: 4.5,
    difficulty: 5.0,
  },
};

const FORMAT_TABLE: Story = {
  daysAgo: 4,
  time: "16:20",
  ask: "format this as a clean table for my lab report: run 1 flow 0.5 ml/min yield 62%, run 2 flow 1.0 yield 71%, run 3 flow 1.5 yield 68%, run 4 flow 2.0 yield 59%",
  type: "mechanical",
  muscle: null,
  mode: "pass_through",
};

// ───────────────────────── Lighter reps (the weekly grid filler) ─────────────────────────

const quick = (
  text: string,
  confidence: number,
  depth: 0 | 1 | 2 | 3 | null,
  seconds: number,
): Step => ({ attempt: text, confidence, depth, seconds });

const LIGHT: Story[] = [
  // ── Week 1 ──
  {
    daysAgo: 20,
    time: "10:15",
    ask: "ideas for my BTP on enzyme immobilisation, need something not already done to death",
    muscle: "ideation",
    mode: "stretch",
    steps: [
      quick(
        "1. immobilise lipase on rice husk silica (cheap waste material)\n2. compare alginate vs chitosan beads over reuse cycles\n3. something with lactase for dairy",
        50,
        2,
        260,
      ),
    ],
    compare: {
      onlyYou: ["Rice husk silica as a cheap support"],
      both: ["Reuse cycles as the key metric"],
      onlyAi: ["Measure enzyme leaching, not just activity"],
      originality: 70,
      ownership: 80,
      calibrationHit: true,
      takeaway: "Cheap waste-derived supports are an angle nobody in our lab has covered.",
    },
  },
  {
    daysAgo: 20,
    time: "21:40",
    ask: "explain michaelis menten kinetics simply",
    muscle: "understanding",
    mode: "socratic",
    steps: [
      quick(
        "rate goes up with substrate until the enzyme is saturated, then flattens at vmax. km is the substrate conc where rate is half of vmax",
        70,
        2,
        120,
      ),
    ],
    compare: {
      onlyYou: ["Saturation framing"],
      both: ["Km = substrate concentration at half Vmax"],
      onlyAi: ["Low Km means high affinity"],
      originality: 60,
      ownership: 82,
      calibrationHit: true,
      takeaway:
        "Km = substrate level at half Vmax; low Km means the enzyme grabs substrate easily.",
    },
    card: {
      front: "What does Km tell you?",
      back: "The substrate concentration at half of Vmax. Low Km = enzyme binds substrate easily (high affinity).",
      dueInDays: 6,
      scheduledDays: 12,
      reps: 3,
      stability: 11,
      difficulty: 3.8,
    },
  },
  {
    daysAgo: 19,
    time: "13:05",
    ask: "should i do CAT prep alongside placements as a backup?",
    muscle: "judgment",
    mode: "critic",
    steps: [
      quick(
        "probably not, placements take all my time till dec and CAT is this month anyway. real backup is the PPO or off-campus",
        65,
        2,
        180,
      ),
    ],
    compare: {
      onlyYou: ["Timeline clash with placement season"],
      both: ["Name the real backup"],
      onlyAi: ["Define what 'plan A failing' looks like first"],
      originality: 72,
      ownership: 88,
      calibrationHit: true,
      takeaway: "A backup only counts if I'd actually have time to do it well.",
    },
  },
  {
    daysAgo: 19,
    time: "18:30",
    ask: "convert this cv text into the IITD latex template format",
    type: "mechanical",
    muscle: null,
    mode: "pass_through",
  },
  {
    daysAgo: 17,
    time: "11:20",
    ask: "linkedin post about finishing my internship",
    muscle: "communication",
    mode: "critic",
    steps: [
      quick(
        "Excited to share that I've completed my summer internship! Grateful to my team for the amazing learning experience.",
        60,
        1,
        70,
      ),
    ],
    compare: {
      onlyYou: ["Thanking the team"],
      both: ["Keep it short"],
      onlyAi: ["Lead with one specific lesson", "Skip 'excited to share'"],
      originality: 45,
      ownership: 70,
      calibrationHit: false,
      takeaway: "Say one thing I learned that someone else could use.",
    },
  },
  {
    daysAgo: 17,
    time: "22:05",
    ask: "25 horses, 5 tracks, no timer. minimum races to find the top 3?",
    muscle: "problem_solving",
    mode: "hint_ladder",
    steps: [
      quick("6? 5 heats then race the winners", 70, 1, 150),
      {
        ai: "Your 6th race tells you the fastest horse. But who could still be 2nd or 3rd? Not every horse in that race is a candidate.",
        rung: "hint",
      },
      quick(
        "winner's heat: 2nd and 3rd. 2nd-place heat: 1st and 2nd. 3rd-place heat: just the winner. that's 5 horses → 7th race. answer 7",
        75,
        3,
        300,
      ),
    ],
    compare: {
      onlyYou: ["Listing the 5 remaining candidates"],
      both: ["7 races"],
      onlyAi: ["Think about who's eliminated, not who's fast"],
      originality: 70,
      ownership: 85,
      calibrationHit: false,
      takeaway: "Eliminate who can't be in the top 3 before racing again.",
    },
  },
  {
    daysAgo: 16,
    time: "20:10",
    ask: "what does a p-value actually mean",
    muscle: "understanding",
    mode: "socratic",
    steps: [
      quick("the probability that the null hypothesis is true?", 60, 0, 60),
      { ai: "If the null were true, what would p = 0.03 be the probability of?" },
      {
        user: "of getting data at least this extreme... oh so it's not P(null is true), it's P(data this extreme | null)",
      },
      quick(
        "p-value = how surprising my data would be if the null were true. P(data at least this extreme | H0), not P(H0 | data).",
        70,
        3,
        200,
      ),
    ],
    compare: {
      onlyYou: ["Flipping the conditional myself"],
      both: ["P(data at least this extreme | H0)"],
      onlyAi: ["Frame it as 'if the null were true'"],
      originality: 58,
      ownership: 86,
      calibrationHit: false,
      takeaway: "A p-value is P(data | null), never P(null | data).",
    },
    card: {
      front: "p = 0.03 means what?",
      back: "If H0 were true, data at least this extreme would show up 3% of the time. It is NOT a 3% chance that H0 is true.",
      dueInDays: 2,
      scheduledDays: 6,
      reps: 2,
      stability: 6.2,
      difficulty: 5.5,
    },
  },
  {
    daysAgo: 15,
    time: "14:00",
    ask: "SOP paragraph: why product management",
    muscle: "writing",
    mode: "critic",
    steps: [
      quick(
        "I have always been passionate about technology and solving problems. Product management combines my love for tech, business and users.",
        55,
        1,
        150,
      ),
    ],
    compare: {
      onlyYou: ["Tech + business angle"],
      both: [],
      onlyAi: ["Use one concrete story, e.g. the call-audit tool", "Cut 'always been passionate'"],
      originality: 40,
      ownership: 68,
      calibrationHit: true,
      takeaway: "Swap 'passionate' for one moment where I actually did PM work.",
    },
  },
  {
    daysAgo: 14,
    time: "09:30",
    ask: "translate this hostel mess notice into hindi",
    type: "mechanical",
    muscle: null,
    mode: "pass_through",
  },

  // ── Week 2: the dip ("im in a hurry") ──
  {
    daysAgo: 13,
    time: "23:20",
    ask: "im in a hurry, just give me 5 guesstimate frameworks for interviews",
    muscle: "problem_solving",
    mode: "hint_ladder",
    status: "skipped",
  },
  {
    daysAgo: 12,
    time: "08:45",
    ask: "im in a hurry, summarise chapter 4 of my mass transfer notes",
    muscle: "understanding",
    mode: "socratic",
    status: "skipped",
  },
  {
    daysAgo: 12,
    time: "16:00",
    ask: "guesstimate: how many cups of chai are sold in delhi every day?",
    muscle: "problem_solving",
    mode: "hint_ladder",
    steps: [
      quick(
        "delhi ~2 crore people, maybe half drink chai, 2 cups each → 2 crore cups but most is made at home. say 30% bought outside → ~60 lakh cups",
        50,
        2,
        240,
      ),
      {
        ai: "Your structure works. Sanity check: does 60 lakh cups match how many chai stalls you'd expect, and how many cups one stall sells?",
        rung: "hint",
      },
      { user: "if a stall does 400 cups a day that's 15,000 stalls. feels plausible for delhi" },
    ],
    compare: {
      onlyYou: ["Home vs bought-outside split", "Stall-count sanity check"],
      both: ["Population → drinkers → cups"],
      onlyAi: ["Cross-check top-down with bottom-up"],
      originality: 75,
      ownership: 87,
      calibrationHit: true,
      takeaway: "Cross-check a top-down guess with a bottom-up one.",
    },
  },
  {
    daysAgo: 11,
    time: "19:30",
    ask: "im in a hurry pls write my cover letter for a consulting role",
    muscle: "writing",
    mode: "critic",
    status: "skipped",
  },
  {
    daysAgo: 11,
    time: "22:50",
    ask: "reply to the society group about the event getting pushed",
    muscle: "communication",
    mode: "critic",
    steps: [
      quick(
        "Hey everyone, the event is postponed to next Saturday because the auditorium wasn't available. Same time. Sorry for the late notice!",
        75,
        2,
        50,
      ),
    ],
    compare: {
      onlyYou: ["The whole message"],
      both: ["New date + reason"],
      onlyAi: ["Put the new date in the first line"],
      originality: 85,
      ownership: 95,
      calibrationHit: true,
      takeaway: "Lead with the new date; the reason comes second.",
    },
  },
  {
    daysAgo: 10,
    time: "12:15",
    ask: "in a hurry. what are good questions to ask the interviewer at the end",
    muscle: "communication",
    mode: "critic",
    status: "skipped",
  },
  {
    daysAgo: 10,
    time: "17:40",
    ask: "fix the grammar in this paragraph from my report",
    type: "mechanical",
    muscle: null,
    mode: "pass_through",
  },
  {
    daysAgo: 10,
    time: "23:55",
    ask: "im in a hurry, give me a product teardown of a food delivery app",
    muscle: "judgment",
    mode: "critic",
    status: "skipped",
  },
  {
    daysAgo: 8,
    time: "20:20",
    ask: "PPO from my internship vs sitting for placements, which is smarter?",
    muscle: "judgment",
    mode: "critic",
    steps: [
      quick(
        "PPO is safe but the role is ops-heavy. placements might get me a PM role but no guarantee. leaning placements because i actually want product, and i can hold the PPO till its deadline",
        55,
        3,
        420,
      ),
    ],
    compare: {
      onlyYou: ["Hold the PPO until its deadline", "Ops vs product role fit"],
      both: ["Compare the downside, not just the upside"],
      onlyAi: ["Get the PPO acceptance deadline in writing"],
      originality: 80,
      ownership: 93,
      calibrationHit: true,
      takeaway: "A safety net only helps if I know when it expires. Check the PPO deadline first.",
    },
  },
  {
    daysAgo: 7,
    time: "15:10",
    ask: "cv bullet for my BTP",
    muscle: "writing",
    mode: "critic",
    steps: [
      quick(
        "Developed rice-husk silica supports for lipase immobilisation, retaining 78% activity after 8 reuse cycles vs 41% for alginate beads.",
        70,
        3,
        190,
      ),
    ],
    compare: {
      onlyYou: ["78% vs 41% after 8 cycles", "Alginate as the baseline"],
      both: ["Compare against a baseline"],
      onlyAi: ["Mention cost if that's the real advantage"],
      originality: 88,
      ownership: 95,
      calibrationHit: true,
      takeaway: "Same rule as the internship bullet: before → after with a number.",
    },
  },

  // ── Week 3: recovery ──
  {
    daysAgo: 6,
    time: "10:40",
    ask: "explain how a UPI payment works end to end",
    muscle: "understanding",
    mode: "socratic",
    steps: [
      quick(
        "my app → NPCI → receiver's bank → money moves. VPA maps to a bank account. PIN authorises it",
        60,
        2,
        200,
      ),
      {
        ai: "Where does your own bank come in, and who actually moves money between the two banks?",
      },
      {
        user: "my app sends it to NPCI, NPCI asks my bank to debit, then tells the receiver's bank to credit. the banks settle with each other later in batches, the instant part is the debit/credit confirmation",
      },
    ],
    compare: {
      onlyYou: ["VPA → bank account mapping", "Instant confirmation vs later settlement"],
      both: ["App → NPCI → payer bank → payee bank"],
      onlyAi: ["Ask who moves the money between banks"],
      originality: 66,
      ownership: 84,
      calibrationHit: true,
      takeaway:
        "UPI feels instant because the debit and credit are confirmed in seconds; banks settle later.",
    },
    card: {
      front: "UPI: what's instant and what isn't?",
      back: "App → NPCI → payer bank debits → NPCI → payee bank credits, all in seconds. Interbank settlement happens later, in batches.",
      dueInDays: 1,
      scheduledDays: 4,
      reps: 1,
      stability: 3.0,
      difficulty: 5.2,
    },
  },
  {
    daysAgo: 5,
    time: "15:30",
    ask: "case: users of an investing app stop their SIPs after month 3. why?",
    muscle: "problem_solving",
    mode: "hint_ladder",
    steps: [
      quick(
        "1. a market dip in the first months scares them\n2. they started with too big an amount\n3. nothing reminds them why they started\ni'd check whether people who stop started with bigger amounts than people who continue",
        60,
        3,
        360,
      ),
    ],
    compare: {
      onlyYou: ["Starting amount vs stopping, as a data check"],
      both: ["Fear after an early dip"],
      onlyAi: ["Segment by first-3-month returns"],
      originality: 84,
      ownership: 92,
      calibrationHit: true,
      takeaway: "Turn every hypothesis into a data check I could actually run.",
    },
  },
  {
    daysAgo: 4,
    time: "11:00",
    ask: "name ideas for my thinking gym app",
    muscle: "ideation",
    mode: "stretch",
    steps: [
      quick(
        "Reps, Unplugged, First Thought, Brainlift (no), Mindset (taken). Reps feels right, short and gym-y",
        75,
        2,
        120,
      ),
    ],
    compare: {
      onlyYou: ["Reps", "First Thought"],
      both: ["Short beats clever"],
      onlyAi: ["Say it out loud: does it work as a verb?"],
      originality: 90,
      ownership: 96,
      calibrationHit: true,
      takeaway: "A name that matches the metaphor beats a clever one.",
    },
  },
  {
    daysAgo: 3,
    time: "13:20",
    ask: "an AI chatbot told me the indian edtech market is $30B by 2025. is that right?",
    muscle: "judgment",
    mode: "critic",
    steps: [
      quick(
        "feels high. different reports say very different things and some count only test prep. i'd want the source and the year it was published before using it",
        55,
        2,
        210,
      ),
    ],
    compare: {
      onlyYou: ["Ask for the source and publish year"],
      both: ["Definitions differ (test prep vs all edtech)"],
      onlyAi: ["Cross-check against two independent reports"],
      originality: 76,
      ownership: 90,
      calibrationHit: true,
      takeaway: "An AI number without a source is a guess. Find the report or don't use it.",
    },
  },
  {
    daysAgo: 3,
    time: "22:30",
    ask: "precision vs recall, i always mix them up",
    muscle: "understanding",
    mode: "socratic",
    steps: [
      quick(
        "precision = of the things i flagged, how many were right. recall = of all the right things, how many did i flag",
        80,
        3,
        90,
      ),
    ],
    compare: {
      onlyYou: ["Both definitions"],
      both: ["'Flagged' as the anchor word"],
      onlyAi: ["Spam filter example to test it"],
      originality: 70,
      ownership: 90,
      calibrationHit: true,
      takeaway: "Precision looks at what I flagged; recall looks at what was really there.",
    },
    card: {
      front: "Precision vs recall?",
      back: "Precision: of what I flagged, how much was right. Recall: of what was actually there, how much did I catch.",
      dueInDays: 5,
      scheduledDays: 7,
      reps: 4,
      stability: 15,
      difficulty: 3.2,
    },
  },
  {
    daysAgo: 2,
    time: "12:10",
    ask: "explain my internship project in 60 seconds for the HR round",
    muscle: "communication",
    mode: "critic",
    steps: [
      quick(
        "At my internship, managers could only manually audit 10–15% of support calls. I built a tool that flagged calls automatically so every call got reviewed, and agent quality scores rose about 30% in two months. What I learned: the metric that mattered was coverage, not speed.",
        75,
        3,
        240,
      ),
    ],
    compare: {
      onlyYou: ["Reusing the CV bullet's numbers", "Ending on what I learned"],
      both: ["Problem → action → result"],
      onlyAi: ["Pause after the 10–15% so it lands"],
      originality: 86,
      ownership: 95,
      calibrationHit: true,
      takeaway: "Reuse the numbers I already own; end with what I learned.",
    },
  },
  {
    daysAgo: 2,
    time: "20:45",
    ask: "sql: second highest salary in each department",
    muscle: "problem_solving",
    mode: "hint_ladder",
    steps: [
      quick(
        "select dept, max(salary) from emp where salary < (select max(salary) from emp) group by dept",
        65,
        1,
        200,
      ),
      {
        ai: "Your subquery finds the highest salary in the whole company. Is that the right thing to compare against for each department?",
        rung: "nudge",
      },
      quick(
        "no, it has to be per department. use a window function: dense_rank() over (partition by dept order by salary desc), keep rank = 2",
        75,
        3,
        180,
      ),
    ],
    compare: {
      onlyYou: ["dense_rank() partitioned by dept"],
      both: ["Per-group, not global"],
      onlyAi: ["Spot that the subquery is global"],
      originality: 72,
      ownership: 88,
      calibrationHit: false,
      takeaway: "Per-group question → partition by, not a global subquery.",
    },
  },
  {
    daysAgo: 1,
    time: "10:30",
    ask: "help me rewrite my 'why PM' answer",
    muscle: "writing",
    mode: "critic",
    steps: [
      quick(
        "At my internship I noticed managers could only check 10–15% of calls. I didn't just build the tool, I spent a week sitting with QA to learn what they actually listened for. That's the part I want to do full time: figure out the real problem before building.",
        70,
        3,
        330,
      ),
    ],
    compare: {
      onlyYou: ["The week sitting with QA", "'Figure out the real problem before building'"],
      both: ["Lead with a story, not an adjective"],
      onlyAi: ["Cut 'I didn't just' to keep it tight"],
      originality: 89,
      ownership: 96,
      calibrationHit: true,
      takeaway: "My best 'why PM' is a story, not an adjective.",
    },
  },
  {
    daysAgo: 1,
    time: "19:00",
    ask: "convert these meeting notes into bullet points",
    type: "mechanical",
    muscle: null,
    mode: "pass_through",
  },
  {
    daysAgo: 1,
    time: "21:15",
    ask: "what metrics should a thinking-gym app track?",
    muscle: "ideation",
    mode: "stretch",
    steps: [
      quick(
        "1. % of asks where the user tried first\n2. depth of the first attempt\n3. how much of the final answer is theirs\n4. whether confidence matched reality\n5. do they remember it a week later",
        65,
        3,
        280,
      ),
    ],
    compare: {
      onlyYou: ["All five metrics"],
      both: ["Tie metrics to habits"],
      onlyAi: ["Add a counter-metric so it can't be gamed"],
      originality: 82,
      ownership: 91,
      calibrationHit: true,
      takeaway: "Every metric should map to a habit, not to time spent in the app.",
    },
  },
  // ── Today: two reps in progress ──
  {
    daysAgo: 0,
    time: "08:40",
    ask: "is a 'drift index' a real metric or just a vanity number?",
    muscle: "judgment",
    mode: "critic",
    status: "sparring",
    steps: [
      quick(
        "useful only if it predicts something, like unplugged scores dropping when drift goes up. otherwise it's vanity",
        60,
        2,
        150,
      ),
      {
        ai: "That's a testable claim. What would you need to see over the next three weeks to believe it?",
      },
    ],
  },
  {
    daysAgo: 0,
    time: "09:10",
    ask: "revise chromatography for tomorrow's quiz: van deemter equation",
    muscle: "understanding",
    mode: "socratic",
    status: "first_thought",
    steps: [
      quick(
        "H = A + B/u + Cu. A = eddy diffusion, B = longitudinal diffusion, C = mass transfer. there's an optimum flow rate where H is lowest",
        65,
        null, // depth judge hasn't run yet
        110,
      ),
    ],
  },
];

const STORIES: Story[] = [
  CV_BULLET,
  ASSIGNMENT_PROBLEM,
  CHROMATOGRAPHY,
  BAYES,
  COLD_EMAIL,
  FORMAT_TABLE,
  ...LIGHT,
];

// ───────────────────────── Fitness trend + unplugged reps ─────────────────────────

/**
 * Profile history, one row per point in time: [daysAgo, autonomy, depth, originality,
 * verification, calibration, retention]. Drift is computed by the scoring engine.
 * Story: fairly independent before placement season (~60), slid to 45 as the season hit,
 * dipped again in the "im in a hurry" week, and is now recovering to 68.
 */
const SNAPSHOT_ROWS: Array<[number, number, number, number, number, number, number]> = [
  [84, 62, 50, 57, 40, 48, 45],
  [77, 63, 51, 58, 41, 49, 46],
  [70, 61, 50, 56, 40, 48, 46],
  [63, 60, 49, 56, 39, 47, 45],
  [56, 58, 48, 55, 38, 47, 44],
  [49, 57, 47, 54, 37, 46, 44], // placement season starts
  [42, 54, 45, 53, 35, 45, 42],
  [35, 51, 42, 52, 33, 44, 40],
  [28, 48, 40, 51, 32, 43, 37],
  [21, 45, 38, 50, 30, 42, 35], // first week on Reps
  [18, 48, 42, 52, 33, 44, 38],
  [15, 52, 47, 55, 37, 46, 44],
  [12, 44, 43, 49, 31, 45, 40], // "im in a hurry" week
  [9, 41, 40, 47, 29, 43, 37],
  [6, 55, 51, 58, 42, 50, 46],
  [3, 62, 57, 63, 50, 56, 53],
  [0, 68, 61, 66, 55, 60, 58],
];

/**
 * Unplugged reps, judged 1–5 by the separate rep judge. Scores improve week on week.
 * All in previous weeks, so this week's challenge is open for the demo.
 */
const UNPLUGGED: Array<{
  daysAgo: number;
  time: string;
  promptId: string;
  answer: string;
  clarity: number;
  depth: number;
  independence: number;
  feedback: string;
}> = [
  {
    daysAgo: 21,
    time: "18:00",
    promptId: "up-mess-food-waste",
    answer:
      "Our mess throws away a lot of food. I'd track waste per dish for two weeks, then cut or shrink the 3 most wasted items. Maybe let people pre-book meals the night before so the cooks know numbers.",
    clarity: 3,
    depth: 2,
    independence: 3,
    feedback: "Clear first fix. What would you measure to know it actually worked?",
  },
  {
    daysAgo: 14,
    time: "21:00",
    promptId: "up-vaccine-efficacy",
    answer:
      "95% efficacy doesn't mean 5% of vaccinated people get sick. It means in the trial, vaccinated people got sick 95% less often than unvaccinated ones. If only 2% of the unvaccinated group got sick, about 0.1% of the vaccinated group would. Same base-rate trap as the test question.",
    clarity: 4,
    depth: 3,
    independence: 4,
    feedback: "The worked number makes it land. Linking it to base rates was your own move.",
  },
  {
    daysAgo: 7,
    time: "17:30",
    promptId: "up-placement-offer-cap",
    answer:
      "No to unlimited applications after an offer. If the top 10% can keep collecting offers, they block slots that would be someone's first job. I'd allow one upgrade: if you hold an offer you can still sit for companies paying meaningfully more, but you must release the first offer within 48 hours. The cost is some unhappy toppers; the gain is more first offers spread across the batch.",
    clarity: 4,
    depth: 4,
    independence: 5,
    feedback: "You took a side, named the trade-off and designed a rule. Strong rep.",
  },
];

// ───────────────────────── Builder ─────────────────────────

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** Stable, readable UUIDs: first group = table, last group = row number. */
const TABLE_PREFIX = {
  users: 1,
  tasks: 2,
  attempts: 3,
  spar_turns: 4,
  comparisons: 5,
  unplugged_reps: 6,
  profile_snapshots: 7,
  recall_cards: 8,
} as const;
function seedId(table: keyof typeof TABLE_PREFIX, n: number): string {
  return `${TABLE_PREFIX[table]}0000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;
}

function localDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function mondayOf(d: Date): string {
  const m = new Date(d);
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return localDate(m);
}

/** Build the full demo dataset relative to `now`. Pure: same `now` → same data. */
export function buildSeedDataset(now: Date = new Date()): Dataset {
  const latest = now.getTime() - MINUTE; // nothing in the seed is in the future
  const iso = (ms: number) => new Date(Math.min(ms, latest)).toISOString();
  const dayStart = (daysAgo: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    d.setHours(0, 0, 0, 0);
    return d;
  };
  const at = (daysAgo: number, time: string) => {
    const [h, m] = time.split(":").map(Number);
    const d = dayStart(daysAgo);
    d.setHours(h, m);
    return d.getTime();
  };

  const tasks: Task[] = [];
  const attempts: Attempt[] = [];
  const sparTurns: SparTurn[] = [];
  const comparisons: Comparison[] = [];
  const recallCards: RecallCard[] = [];

  const ordered = [...STORIES].sort((a, b) => at(a.daysAgo, a.time) - at(b.daysAgo, b.time));

  for (const story of ordered) {
    const taskId = seedId("tasks", tasks.length + 1);
    const start = at(story.daysAgo, story.time);
    tasks.push({
      id: taskId,
      user_id: DEMO_USER_ID,
      raw_ask: story.ask,
      type: story.type ?? "thinking",
      muscle: story.muscle,
      mode: story.mode,
      status: story.status ?? "done",
      first_thought_prompt: story.muscle ? thinkingDefaults(story.muscle).firstThoughtPrompt : null,
      override: null,
      created_at: iso(start),
    });

    let cursor = start;
    let lastAttemptText: string | null = null;
    let firstConfidence: number | null = null;
    let lastDepth = 0;
    const userMessages: string[] = [];
    for (const step of story.steps ?? []) {
      if ("attempt" in step) {
        cursor += Math.ceil(step.seconds / 60) * MINUTE;
        lastAttemptText = step.attempt;
        firstConfidence ??= step.confidence;
        lastDepth = step.depth ?? lastDepth;
        attempts.push({
          id: seedId("attempts", attempts.length + 1),
          task_id: taskId,
          text: step.attempt,
          confidence: step.confidence,
          depth_score: step.depth,
          seconds_spent: step.seconds,
          created_at: iso(cursor),
        });
      } else {
        cursor += MINUTE;
        if ("user" in step) userMessages.push(step.user);
        sparTurns.push({
          id: seedId("spar_turns", sparTurns.length + 1),
          task_id: taskId,
          role: "ai" in step ? "ai" : "user",
          content: "ai" in step ? step.ai : step.user,
          hint_rung: "ai" in step ? (step.rung ?? null) : null,
          payload: null,
          guard: null,
          created_at: iso(cursor),
        });
      }
    }

    if (story.compare && firstConfidence !== null) {
      const c = story.compare;
      cursor += 3 * MINUTE;
      comparisons.push({
        id: seedId("comparisons", comparisons.length + 1),
        task_id: taskId,
        only_you: c.onlyYou,
        both: c.both,
        only_ai: c.onlyAi,
        originality: c.originality,
        ownership: c.ownership,
        calibration_hit: calibrationHit(firstConfidence, lastDepth >= 2),
        final_text: c.finalText ?? lastAttemptText,
        baseline_points: [...c.both, ...c.onlyAi],
        final_score: lastDepth,
        final_strong: lastDepth >= 2,
        pushed_back: pushedBackHeuristic(userMessages),
        takeaway: c.takeaway,
        created_at: iso(cursor),
      });
    }

    if (story.card) {
      const k = story.card;
      cursor += MINUTE;
      const due =
        k.dueInDays <= 0
          ? Math.max(dayStart(0).getTime(), now.getTime() - 3 * 60 * MINUTE) // earlier today
          : dayStart(-k.dueInDays).getTime() + 9 * 60 * MINUTE; // 9am on the due day
      const lastReview = due - k.scheduledDays * DAY;
      recallCards.push({
        id: seedId("recall_cards", recallCards.length + 1),
        user_id: DEMO_USER_ID,
        task_id: taskId,
        front: k.front,
        back: k.back,
        fsrs_state: {
          due: new Date(due).toISOString(),
          stability: k.stability,
          difficulty: k.difficulty,
          elapsed_days: Math.max(0, Math.round((now.getTime() - lastReview) / DAY)),
          scheduled_days: k.scheduledDays,
          reps: k.reps,
          lapses: k.lapses ?? 0,
          state: k.reps <= 1 ? "learning" : k.lapses ? "relearning" : "review",
          last_review: iso(lastReview),
          learning_steps: 0,
        },
        created_at: iso(cursor),
      });
    }
  }

  const autonomySeries: Array<{ date: string; value: number }> = [];
  const profileSnapshots: ProfileSnapshot[] = SNAPSHOT_ROWS.map(
    ([daysAgo, autonomy, depth, originality, verification, calibration, retention], i) => {
      const date = localDate(dayStart(daysAgo));
      autonomySeries.push({ date, value: autonomy });
      return {
        id: seedId("profile_snapshots", i + 1),
        user_id: DEMO_USER_ID,
        date,
        autonomy,
        depth,
        originality,
        verification,
        calibration,
        retention,
        drift: driftIndex(autonomySeries, dayStart(daysAgo)),
      };
    },
  );
  const latestSnapshot = profileSnapshots.at(-1)!;

  const unpluggedReps: UnpluggedRep[] = UNPLUGGED.map((u, i) => ({
    id: seedId("unplugged_reps", i + 1),
    user_id: DEMO_USER_ID,
    week: mondayOf(dayStart(u.daysAgo)),
    prompt_id: u.promptId,
    answer: u.answer,
    clarity: u.clarity,
    feedback: u.feedback,
    depth: u.depth,
    independence: u.independence,
    created_at: iso(at(u.daysAgo, u.time)),
  }));

  const dataset: Dataset = {
    users: [
      {
        id: DEMO_USER_ID,
        name: DEMO_PERSONA.name,
        scaffolding_level: scaffoldingFor(latestSnapshot),
        keep_full_text: true,
        created_at: iso(at(21, "09:00")),
      },
    ],
    tasks,
    attempts,
    spar_turns: sparTurns,
    comparisons,
    unplugged_reps: unpluggedReps,
    profile_snapshots: profileSnapshots,
    recall_cards: recallCards,
  };

  // Fail loudly in dev if an edit to the seed breaks the schema.
  return DatasetSchema.parse(dataset);
}
