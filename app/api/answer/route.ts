import { streamAnswer } from "@/lib/ai/agents/answer";
import { clientIp, createRateLimiter } from "@/lib/api/rate-limit";
import { ClassifyRequestSchema } from "@/types/ai";

const limiter = createRateLimiter({ limit: 15, windowMs: 60_000 });

/** POST { ask } → streamed text/plain answer. Header x-reps-mock: 1 in mock mode. */
export async function POST(request: Request): Promise<Response> {
  const gate = limiter.check(clientIp(request));
  if (!gate.ok) {
    return Response.json(
      { error: "Thoda slow down. Too many requests, try again in a bit." },
      { status: 429, headers: { "Retry-After": String(gate.retryAfterSec) } },
    );
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const parsed = ClassifyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
  return streamAnswer(parsed.data.ask);
}
