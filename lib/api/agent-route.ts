import type { z } from "zod";

import { clientIp, createRateLimiter } from "@/lib/api/rate-limit";
import type { AgentResult } from "@/types/ai";

/**
 * Shared POST handler for agent routes: rate limit → parse + validate body → run agent.
 * Agents never throw, so the only error responses are 400 (bad input) and 429 (slow down).
 */
export function agentRoute<S extends z.ZodType, T>(opts: {
  schema: S;
  limit: { limit: number; windowMs: number };
  run: (body: z.infer<S>) => Promise<AgentResult<T>>;
}) {
  const limiter = createRateLimiter(opts.limit);

  return async function POST(request: Request): Promise<Response> {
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
    const parsed = opts.schema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: "Invalid request", issues: parsed.error.issues.map((i) => i.message) },
        { status: 400 },
      );
    }

    const { data, meta } = await opts.run(parsed.data);
    return Response.json({
      result: data,
      mock: meta.mock,
      fallback: meta.fallback,
      meta: {
        model: meta.model,
        promptVersion: meta.promptVersion,
        shortCircuit: meta.shortCircuit,
        calls: meta.calls,
        latencyMs: meta.latencyMs,
        usage: meta.usage,
      },
    });
  };
}
