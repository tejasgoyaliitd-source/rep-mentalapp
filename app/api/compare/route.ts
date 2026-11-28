import { runCompare } from "@/lib/ai/agents/originality";
import { clientIp, createRateLimiter } from "@/lib/api/rate-limit";
import { CompareRequestSchema } from "@/types/compare";

const limiter = createRateLimiter({ limit: 10, windowMs: 60_000 });

/** POST CompareRequest → CompareResult (originality, columns, final judge, verification). */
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
  const parsed = CompareRequestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  return Response.json(await runCompare(parsed.data));
}
