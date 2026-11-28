import { runSpar } from "@/lib/ai/agents/spar";
import { clientIp, createRateLimiter } from "@/lib/api/rate-limit";
import { SparRequestSchema, type SparStreamEvent } from "@/types/spar";

const limiter = createRateLimiter({ limit: 20, windowMs: 60_000 });

/**
 * POST SparRequest → NDJSON stream of SparStreamEvent.
 * The reply is generated and passed through the guardrail FIRST, then streamed word by word.
 * Nothing the guardrail hasn't vetted ever reaches the user.
 */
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
  const parsed = SparRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid request", issues: parsed.error.issues.map((i) => i.message) },
      { status: 400 },
    );
  }

  const { response, guard, meta } = await runSpar(parsed.data);
  const encoder = new TextEncoder();
  const words = response.message.match(/\S+\s*/g) ?? [response.message];
  const send = (c: ReadableStreamDefaultController<Uint8Array>, e: SparStreamEvent) =>
    c.enqueue(encoder.encode(`${JSON.stringify(e)}\n`));

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      for (let i = 0; i < words.length; i += 2) {
        send(controller, { type: "delta", text: words.slice(i, i + 2).join("") });
        await new Promise((r) => setTimeout(r, 22));
      }
      send(controller, {
        type: "final",
        response,
        guard,
        mock: meta.mock,
        fallback: meta.fallback,
      });
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
