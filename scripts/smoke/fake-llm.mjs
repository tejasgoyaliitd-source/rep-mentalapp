/**
 * A fake OpenAI-compatible LLM server for testing the REAL agent code path without a key.
 * It recognises each Reps prompt by a phrase in its system prompt and returns valid JSON
 * (or an SSE stream for the answer route). It is not a model: answers are templated.
 *
 *   node scripts/smoke/fake-llm.mjs            # port 8799
 *   E2E_LLM=fake pnpm test:e2e                 # runs the e2e suite through it
 */
import http from "node:http";

const PORT = Number(process.env.FAKE_LLM_PORT ?? 8799);

const tag = (text, name) => {
  const m = new RegExp(`<${name}>\\n?([\\s\\S]*?)\\n?</${name}>`).exec(text);
  return m ? m[1].trim() : "";
};

function classify(ask) {
  if (/\b(format|table|translate|convert)\b/i.test(ask)) {
    return {
      type: "mechanical",
      muscle: null,
      mode: "pass_through",
      reason: "Just formatting. AI's got it.",
      first_thought_prompt: null,
    };
  }
  const pick = [
    [/\b(cv|resume|bullet|sop)\b/i, "writing", "critic", "Write your rough version of the bullet."],
    [/\b(ideas?|pick a problem|assignment)\b/i, "ideation", "stretch", "Write your 3 ideas first."],
    [
      /\b(explain|what is|chromatography)\b/i,
      "understanding",
      "socratic",
      "Explain it like you're teaching a friend.",
    ],
    [
      /\b(chance|probability|aptitude)\b/i,
      "problem_solving",
      "hint_ladder",
      "What's your answer, and how did you get there?",
    ],
    [/\b(email|mail|message)\b/i, "communication", "critic", "Draft it rough."],
  ].find(([re]) => re.test(ask)) ?? [null, "judgment", "socratic", "Which way are you leaning?"];
  return {
    type: "thinking",
    muscle: pick[1],
    mode: pick[2],
    reason: "Your thinking first. (fake LLM)",
    first_thought_prompt: pick[3],
  };
}

function respond(system, user) {
  if (system.includes("front door of Reps")) return classify(tag(user, "ask"));
  if (system.includes("depth judge"))
    return { score: 3, passes: true, feedback: "Real rep. (fake LLM)", what_to_add: null };
  if (system.includes("You audit one reply"))
    return { rewrote_user_text: false, gave_away_answer: false, evidence: "" };
  if (system.includes("Mode: **critic**")) {
    const draft = tag(user, "current_draft") || tag(user, "first_attempt");
    const words = draft.split(/\s+/);
    return {
      message: "Which of these would a reader trip on first? (fake LLM)",
      weak_lines: [
        {
          quote: words.slice(0, Math.min(5, words.length)).join(" "),
          why: "What changed because of this?",
        },
      ],
      scores: { clarity: 3, specificity: 3, impact: 2, voice: 4 },
    };
  }
  if (system.includes("Mode: **stretch**")) {
    const draft = tag(user, "current_draft") || tag(user, "first_attempt");
    const ideas = draft
      .split("\n")
      .map((l) => l.replace(/^\s*\d+[.)]\s*/, "").trim())
      .filter(Boolean);
    const latest = tag(user, "latest_user_message");
    if (/^wild idea:/i.test(latest)) ideas.push(latest.replace(/^wild idea:\s*/i, ""));
    return {
      message: "Which one survives? (fake LLM)",
      ideas: ideas.map((idea) => ({
        idea: idea.slice(0, 120),
        steelman: "You've seen it firsthand.",
        attack: "Who else has it badly?",
      })),
      wild_prompt: "What's the opposite idea?",
    };
  }
  if (system.includes("Mode: **socratic**"))
    return {
      message: "Wait, so if the column gets longer, does resolution go up or down? (fake LLM)",
    };
  if (system.includes("Mode: **hint_ladder**")) {
    const rung = tag(user, "requested_rung");
    return {
      message:
        rung === "none"
          ? "Which step are you least sure about? (fake LLM)"
          : `${rung[0].toUpperCase()}${rung.slice(1)}: count people, not percentages. (fake LLM)`,
    };
  }
  if (system.includes("generic, competent AI assistant"))
    return { points: ["Lead with the result", "Quantify the impact", "Keep it short"] };
  if (system.includes("sort ideas into three columns")) {
    const pts = (tag(user, "student_points").match(/^- .+$/gm) ?? []).map((p) => p.slice(2));
    const ai = (tag(user, "ai_points").match(/^- .+$/gm) ?? []).map((p) => p.slice(2));
    return { only_you: pts, both: [], only_ai: ai };
  }
  if (system.includes("FINAL take")) return { score: 2, strong: true, note: "Solid. (fake LLM)" };
  if (system.includes("push back on, question")) return { pushed_back: true, evidence: "" };
  if (system.includes("unplugged rep"))
    return { clarity: 4, depth: 3, independence: 4, feedback: "Clear and your own. (fake LLM)" };
  return { message: "ok" };
}

const ANSWER =
  "Here's your table:\n\n| Run | Flow | Yield |\n| --- | --- | --- |\n| 1 | 0.5 | 62% |\n| 2 | 1.0 | 71% |\n| 3 | 1.5 | 68% |\n";

http
  .createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      let j;
      try {
        j = JSON.parse(body || "{}");
      } catch {
        res.writeHead(400).end();
        return;
      }
      // Mirror Anthropic's OpenAI-compatible endpoint: current Claude models 400 on temperature < 1.
      if (
        String(j.model).startsWith("claude-") &&
        typeof j.temperature === "number" &&
        j.temperature < 1
      ) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { message: "temperature below 1 is not supported" } }));
        return;
      }
      const msgs = j.messages ?? [];
      const system = msgs
        .filter((m) => m.role === "system")
        .map((m) => (typeof m.content === "string" ? m.content : JSON.stringify(m.content)))
        .join("\n");
      const user =
        msgs
          .filter((m) => m.role === "user")
          .map((m) => (typeof m.content === "string" ? m.content : JSON.stringify(m.content)))
          .at(-1) ?? "";
      const usage = { prompt_tokens: 200, completion_tokens: 60, total_tokens: 260 };

      if (j.stream) {
        res.writeHead(200, { "content-type": "text/event-stream" });
        const words = ANSWER.match(/\S+\s*/g) ?? [ANSWER];
        for (const w of words) {
          res.write(
            `data: ${JSON.stringify({ id: "f", object: "chat.completion.chunk", created: 0, model: j.model, choices: [{ index: 0, delta: { content: w }, finish_reason: null }] })}\n\n`,
          );
        }
        res.write(
          `data: ${JSON.stringify({ id: "f", object: "chat.completion.chunk", created: 0, model: j.model, choices: [{ index: 0, delta: {}, finish_reason: "stop" }], usage })}\n\n`,
        );
        res.end("data: [DONE]\n\n");
        return;
      }
      const content = JSON.stringify(respond(system, user));
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          id: "f",
          object: "chat.completion",
          created: 0,
          model: j.model,
          choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
          usage,
        }),
      );
    });
  })
  .listen(PORT, () => console.log(`fake LLM on http://127.0.0.1:${PORT}/v1`));
