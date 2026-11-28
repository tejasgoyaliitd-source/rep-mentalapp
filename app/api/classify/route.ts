import { classifyAsk } from "@/lib/ai/agents/classifier";
import { agentRoute } from "@/lib/api/agent-route";
import { ClassifyRequestSchema } from "@/types/ai";

/** POST { ask } → { result: ClassifierOutput, mock, fallback, meta } */
export const POST = agentRoute({
  schema: ClassifyRequestSchema,
  limit: { limit: 20, windowMs: 60_000 },
  run: ({ ask }) => classifyAsk(ask),
});
