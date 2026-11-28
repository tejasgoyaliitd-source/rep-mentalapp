# Final build checklist

Status: ✅ done · ⚠️ done with a deviation (see note) · ❌ not done (see why) · ⏳ pending

## Phase A — You vs AI + Own it

- ⚠️ A1 Originality agent: blind baseline answer (no user context), embed user + AI points, small-model sort into only_you / both / only_ai, originality = share of user points below a cosine threshold (config)
  - User points are split deterministically (list items → sentences → clauses) instead of by an LLM, so originality is reproducible and explainable. Without EMBEDDINGS_* keys a local hashed bag-of-words vector is used (own threshold, 0.35 vs 0.80).
- ✅ A2 Calibration: confidence vs judged final strength; hit rule (≥70 & strong, ≤40 & not strong); running Brier per user
  - Brier is recomputed from all of a user's reps (running = cumulative), exposed in Phase B. Middle confidence (41–69) is never a hit, per the rule as written.
- ✅ A3 Ownership: % of final text not copied from AI (4-gram overlap)
- ✅ A4 Compare UI: three columns, rewarding "only you", originality / independence / calibration line
- ✅ A5 Own it: prefilled with the user's latest attempt, takeaway, ownership %, task complete, recall card, home + toast

## Phase B — Scoring engine

- ⚠️ B1 Six dimensions 0–100 with EMA (alpha in config): autonomy, depth, originality, verification (LLM-judged pushback), calibration (Brier), retention (recall)
  - Calibration is an EMA of each rep's scaled Brier (so it reacts like the others); the cumulative running Brier is shown separately. Retention is the average FSRS retrievability of all cards, fed into the EMA on each rep and each review.
- ✅ B2 Drift index (4-week minus 12-week autonomy) + gentle nudge on home
  - Drift is computed from the daily profile snapshots. The nudge component ships here and is placed on the rebuilt home in Phase C.
- ✅ B3 Scaffolding level auto-updates from the profile; spar reads it
- ✅ B4 Vitest unit tests for every scoring function + docs/scoring.md
  - 61 unit tests at the end of Phase B.

## Phase C — Gym, fitness, journal

- ✅ C1 Home: 6 muscle cards with progress rings (target 5/week), weakest muscle + one-click rep, streak + habit strength, last 5 reps, due cards
  - Each muscle card also links to /ask with that muscle's suggested prompt. The top bar now shows the real name + streak (was hardcoded).
- ✅ C2 Fitness: radar (now vs 3 weeks ago), autonomy line + drift, unplugged trend, calibration curve, due cards, tooltips (recharts)
  - Chart animations are off (calmer, and they stalled in background tabs). Tooltips are keyboard-focusable ⓘ icons.
- ✅ C3 Journal: searchable takeaways, muscle filter, links to tasks

## Phase D — Unplugged + recall

- ✅ D1 Prompt bank (~20), weekly rotation
  - 20 prompts, rotation by ISO week since a fixed Monday. Seeded unplugged reps are in previous weeks so the demo's current week is open.
- ✅ D2 5-minute timer, no AI on screen, paste disabled with a note
  - Paste and drop are blocked with a friendly note. The draft + start time survive a refresh (local storage), so a reload doesn't restart the clock.
- ✅ D3 Separate rep judge (prompt + answer only), 1–5 scores + feedback
  - The mock judge doesn't check whether the answer matches the prompt; the real prompt does.
- ✅ D4 Recall review with ts-fsrs (again / hard / good / easy), from home + fitness
  - Keyboard: space to flip, 1–4 to rate. 'Again' re-queues the card in the same session. Each review updates the retention dimension.

## Phase E — Auth, analytics, polish, privacy

- ⚠️ E1 Supabase magic link, landing page with "Try the demo as Tejas", empty profile + 3-step onboarding
  - Built: landing (try demo / sign in), /login magic link (PKCE), /auth/callback, 3-step /onboarding, /settings. NOT tested end to end: there's no Supabase project to send a real magic link from. Onboarding state is a per-browser flag.
- ⚠️ E2 PostHog events (12 listed) + /dev/metrics
  - All 12 events, exactly as named; PostHog only when NEXT_PUBLIC_POSTHOG_KEY is set (no key here, so captures weren't verified against PostHog). /dev/metrics is per-user: RLS stops the browser reading other users, so cross-user numbers need PostHog or a service-role job.
- ⚠️ E3 Polish pass: empty / loading / error states, toasts, shortcuts, focus + aria, 375px + 1280px
  - Done: skeletons/empty/error states on every new screen, toasts, Ctrl/⌘+Enter, space + 1–4 on recall, focus rings, aria labels, compact spar header on phones, landing no longer greets Tejas before you enter. The 375px/1280px sweep is done with Playwright screenshots in Phase F.
- ⚠️ E4 Privacy: scores-not-drafts by default for real users, keep-full-text setting, delete my data
  - Scrub runs after Own it and after a skip, signed-in users only. 'Delete my data' deletes every app row; the Supabase auth account itself needs a service-role server function, so it isn't deleted. In the demo it resets the seed.

## Phase F — Testing, demo, deploy

- ✅ F1 Playwright e2e: 6 demo flows + unplugged + recall, mock mode
  - 8 Playwright flows on the production build: cv bullet, assignment ideas, chromatography, bayes, cold email, format table, unplugged, recall. All pass in mock mode.
- ⚠️ F2 Works with no keys and with real keys
  - No keys: all 8 pass. Real keys: none available here, so the same 8 flows run through the REAL LLM code path (client, JSON parsing, guardrail, SSE streaming) against scripts/smoke/fake-llm.mjs, a templated OpenAI-compatible server (E2E_LLM=fake): all 8 pass. Prompt quality with a real model is still untested.
- ✅ F3 Production build clean; Lighthouse ≥ 90 perf + a11y on home and /ask
  - Build: 0 errors, 0 warnings. Lighthouse (mobile preset): home 90–95 perf (3 runs), /ask 95–97; accessibility 100 and best practices 100 on both. Done by lazy-loading the demo seed, supabase-js, posthog-js and the markdown renderer, plus a server-rendered landing.
- ❌ F4 Vercel deploy + env vars + Supabase migrations + live URL
  - Not done: this machine has no Vercel CLI login and no Supabase account access, and creating or signing into those accounts has to be the owner. The app is deploy-ready with ZERO env vars (the demo works offline and falls back to it if Supabase errors). Exact steps: docs/deploy.md.
- ✅ F5 README refresh
- ✅ F6 docs/demo-script.md (90 seconds)
  - docs/demo-script.md
