"use client";

import type { PostHog } from "posthog-js";

/**
 * Product events. PostHog when NEXT_PUBLIC_POSTHOG_KEY is set (loaded lazily, so it costs
 * nothing without a key); otherwise a console line in dev and nothing in production.
 */
export type EventName =
  | "ask_submitted"
  | "classified"
  | "override_used"
  | "first_thought_checked"
  | "ai_unlocked"
  | "hurry_used"
  | "hint_rung_used"
  | "spar_done"
  | "compare_viewed"
  | "rep_completed"
  | "unplugged_done"
  | "recall_reviewed";

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
let client: Promise<PostHog | null> | null = null;

function posthog(): Promise<PostHog | null> {
  if (!KEY || typeof window === "undefined") return Promise.resolve(null);
  client ??= import("posthog-js")
    .then(({ default: ph }) => {
      ph.init(KEY, {
        api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
        autocapture: false,
        capture_pageview: true,
        persistence: "localStorage",
        // We never send draft text: only ids, enums and scores.
        property_denylist: ["text", "answer", "final_text"],
      });
      return ph;
    })
    .catch(() => null);
  return client;
}

export function track(event: EventName, props: Record<string, unknown> = {}): void {
  if (!KEY) {
    if (process.env.NODE_ENV !== "production") console.info(`[track] ${event}`, props);
    return;
  }
  // Analytics must never break a screen.
  void posthog()
    .then((ph) => ph?.capture(event, props))
    .catch(() => undefined);
}

/** Real users only. The demo stays anonymous. */
export function identify(userId: string): void {
  void posthog()
    .then((ph) => ph?.identify(userId))
    .catch(() => undefined);
}
