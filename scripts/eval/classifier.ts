/**
 * pnpm eval:classifier [--mock]
 * Prints expected vs got for each ask so the classifier prompt can be tuned.
 */
import { classifyAsk } from "@/lib/ai/agents/classifier";
import type { Muscle, TaskMode, TaskType } from "@/types";
import type { AgentMeta } from "@/types/ai";

import { printTable, setupEval, summariseMeta } from "./shared";

interface Case {
  ask: string;
  type: TaskType;
  muscle?: Muscle;
  /** Only where one mode is clearly right. */
  mode?: TaskMode;
  /** Honest borderline: worth eyeballing even when it "passes". */
  borderline?: string;
}

const CASES: Case[] = [
  // ── From the seed ──
  {
    ask: "write a strong cv bullet for the call audit tool i built in my summer internship",
    type: "thinking",
    muscle: "writing",
    mode: "critic",
  },
  {
    ask: "help me pick a problem for my APM hiring assignment. they want a deployed web app solving a problem i've faced firsthand",
    type: "thinking",
    muscle: "ideation",
    mode: "stretch",
  },
  {
    ask: "explain resolution in chromatography for my bioseparation endsem",
    type: "thinking",
    muscle: "understanding",
    mode: "socratic",
  },
  {
    ask: "aptitude q: a disease affects 1% of people. a test catches 95% of cases but also flags 5% of healthy people. you test positive. what's the chance you actually have it?",
    type: "thinking",
    muscle: "problem_solving",
    mode: "hint_ladder",
  },
  {
    ask: "write a cold email to a senior alum (PM at a fintech) asking for advice on breaking into product management",
    type: "thinking",
    muscle: "communication",
    mode: "critic",
  },
  {
    ask: "format this as a clean table for my lab report: run 1 flow 0.5 ml/min yield 62%, run 2 flow 1.0 yield 71%, run 3 flow 1.5 yield 68%",
    type: "mechanical",
  },
  { ask: "convert this cv text into the IITD latex template format", type: "mechanical" },
  { ask: "translate this hostel mess notice into hindi", type: "mechanical" },
  {
    ask: "PPO from my internship vs sitting for placements, which is smarter?",
    type: "thinking",
    muscle: "judgment",
  },
  {
    ask: "guesstimate: how many cups of chai are sold in delhi every day?",
    type: "thinking",
    muscle: "problem_solving",
  },
  {
    ask: "an AI chatbot told me the indian edtech market is $30B by 2025. is that right?",
    type: "thinking",
    muscle: "judgment",
    mode: "critic",
  },
  { ask: "what metrics should a thinking-gym app track?", type: "thinking", muscle: "ideation" },
  {
    ask: "explain my internship project in 60 seconds for the HR round",
    type: "thinking",
    muscle: "communication",
    borderline: "says 'explain' but it's a pitch, not a concept",
  },
  {
    ask: "im in a hurry, just give me 5 guesstimate frameworks for interviews",
    type: "thinking",
    muscle: "problem_solving",
    borderline: "urgency shouldn't flip it to mechanical",
  },

  // ── Tricky ones ──
  {
    ask: "rewrite this email to sound more formal: hey prof, cant make it tmrw, will submit by monday",
    type: "mechanical",
    borderline: "their own email, tone change only",
  },
  {
    ask: "which internship offer should i take, the fintech one in bangalore or the consulting one in gurgaon?",
    type: "thinking",
    muscle: "judgment",
    mode: "socratic",
  },
  {
    ask: "summarise chapter 4 of my mass transfer notes",
    type: "thinking",
    muscle: "understanding",
    borderline: "summary of course notes = exam prep, not a doc they didn't write?",
  },
  {
    ask: "summarise this 40 page research paper so i can cite it in my lit review",
    type: "mechanical",
  },
  { ask: "write a python script to rename all files in a folder to lowercase", type: "mechanical" },
  {
    ask: "schedule a 30 min sync with my project group next week, find a slot that works for everyone",
    type: "mechanical",
  },
  { ask: "fix the grammar in this paragraph from my report", type: "mechanical" },
  { ask: "cite this paper in APA format", type: "mechanical" },
  {
    ask: "what should i say when the interviewer asks 'why should we hire you'?",
    type: "thinking",
    muscle: "communication",
    borderline: "could be writing",
  },
  {
    ask: "give me 10 startup ideas in edtech",
    type: "thinking",
    muscle: "ideation",
    mode: "stretch",
  },
  {
    ask: "debug why my react useEffect runs twice",
    type: "thinking",
    muscle: "problem_solving",
    borderline: "could be mechanical if they just want the fix",
  },
];

async function main() {
  setupEval("Classifier eval");
  const rows: string[][] = [];
  const metas: AgentMeta[] = [];
  let typeOk = 0;
  let muscleOk = 0;
  let muscleTotal = 0;
  let modeOk = 0;
  let modeTotal = 0;

  for (const [i, c] of CASES.entries()) {
    const { data, meta } = await classifyAsk(c.ask);
    metas.push(meta);
    const tOk = data.type === c.type;
    const mOk = c.muscle ? data.muscle === c.muscle : true;
    const dOk = c.mode ? data.mode === c.mode : true;
    if (tOk) typeOk++;
    if (c.muscle) {
      muscleTotal++;
      if (mOk) muscleOk++;
    }
    if (c.mode) {
      modeTotal++;
      if (dOk) modeOk++;
    }

    const expected = c.type === "mechanical" ? "mechanical" : `thinking/${c.muscle}`;
    const got = data.type === "mechanical" ? "mechanical" : `thinking/${data.muscle}`;
    const verdict = !tOk ? "✗ TYPE" : !mOk ? "✗ muscle" : !dOk ? "~ mode" : "✓";
    rows.push([
      String(i + 1),
      c.ask,
      expected,
      got,
      `${data.mode}${c.mode && !dOk ? ` (want ${c.mode})` : ""}`,
      `${verdict}${c.borderline ? " ⚑" : ""}`,
      data.reason,
    ]);
  }

  printTable(
    ["#", "ask", "expected", "got", "mode", "ok", "reason"],
    rows,
    [2, 44, 22, 22, 24, 10, 60],
  );
  console.log(
    `\ntype ${typeOk}/${CASES.length} · muscle ${muscleOk}/${muscleTotal} · mode ${modeOk}/${modeTotal}`,
  );
  console.log(summariseMeta(metas));
  console.log("⚑ = honest borderline case, worth eyeballing even when it passes\n");
  for (const [i, c] of CASES.entries())
    if (c.borderline) console.log(`  #${i + 1} ⚑ ${c.borderline}`);
}

void main();
