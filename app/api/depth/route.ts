import { judgeDepth } from "@/lib/ai/agents/depth-judge";
import { agentRoute } from "@/lib/api/agent-route";
import { DepthRequestSchema } from "@/types/ai";

/** POST { ask, attempt } → { result: DepthJudgeOutput, mock, fallback, meta } */
export const POST = agentRoute({
  schema: DepthRequestSchema,
  limit: { limit: 30, windowMs: 60_000 },
  run: ({ ask, attempt }) => judgeDepth(ask, attempt),
});
