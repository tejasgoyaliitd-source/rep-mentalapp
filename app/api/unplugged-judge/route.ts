import { judgeUnplugged, UnpluggedJudgeRequestSchema } from "@/lib/ai/agents/unplugged-judge";
import { agentRoute } from "@/lib/api/agent-route";

/** POST { challenge, answer } → { result: {clarity, depth, independence, feedback}, mock, … } */
export const POST = agentRoute({
  schema: UnpluggedJudgeRequestSchema,
  limit: { limit: 10, windowMs: 60_000 },
  run: ({ challenge, answer }) => judgeUnplugged(challenge, answer),
});
