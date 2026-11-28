# Reps: a gym for your own thinking

**The problem.** Everyone around me, me included, asks AI first for everything: CV bullets, assignment ideas, exam prep, emails. The outputs get better. Our own thinking gets weaker.

**The product.** Reps sits in front of AI. You still get AI help, but only after one rep of your own thinking. Busywork (formatting, translating) goes straight through with no friction, because the point isn't to be anti-AI. It's to keep the thinking yours.

![Today's gym](docs/screenshots/desktop-02-gym.png)

## How the loop works

1. **Ask.** Paste what you were about to ask AI. A classifier decides whether it's a _thinking_ task (which muscle, which mode) or _mechanical_ (answered instantly). Override it in one click; overrides are logged to tune the prompt.
2. **First thought.** Write your own attempt and say how sure you are. A depth judge (relevance, specificity, commitment, _not_ length) unlocks AI only after a real rep. "I'm in a hurry" is always there, guilt-free; it's just logged as a skipped rep.
3. **Spar.** AI critiques (critic), plays a confused junior (socratic), steelmans and attacks your ideas (stretch), or gives graded hints (hint ladder). It **never rewrites your text**. A guardrail checks every reply before you see it (rules plus a small-model check), regenerates once if it broke a rule, and logs every violation. The hint ladder costs independence: nudge −5, hint −15, worked step −30, reveal −50.
4. **You vs AI.** A _blind_ AI answers the same question without seeing your work. Embeddings and a small-model sort split everything into **only you / both / only AI**, with originality, independence and calibration.
5. **Own it.** Write the final in your own words (ownership = share not copied from AI) and a one-line takeaway, which becomes a spaced-repetition recall card.
6. **Train.** Today's gym (6 muscles, weekly targets, streak and habit strength), Thinking fitness (6 dimensions, drift, calibration curve), a weekly 5-minute **unplugged rep** with no AI and a separate judge, recall reviews (FSRS) and a searchable journal.

| Spar (critic)                                    | You vs AI                                    | Thinking fitness                             |
| ------------------------------------------------ | -------------------------------------------- | -------------------------------------------- |
| ![](docs/screenshots/desktop-04-spar-critic.png) | ![](docs/screenshots/desktop-05-compare.png) | ![](docs/screenshots/desktop-06-fitness.png) |

Mobile screenshots are in `docs/screenshots/mobile-*.png`.

## Try it

The live link opens on a landing page. **Try the demo as Tejas** loads a lived-in account (3 weeks of reps by a final-year IIT Delhi student in placement season) that runs entirely in your browser. No sign-up, and no backend needed. A 90-second walkthrough is in [docs/demo-script.md](docs/demo-script.md).

## Tech stack

- **Next.js 16** (App Router, Cache Components, React Compiler), **TypeScript strict**, **Tailwind v4** + **shadcn/ui**, light theme only, Inter
- **Vercel AI SDK v7** with one OpenAI-compatible client: switch Claude / Gemini / OpenRouter with env vars. A small model for judging, a large one for sparring.
- **Zod** schemas are the single source of truth for DB rows _and_ LLM JSON (validate → one repair retry → safe fallback; agents never throw)
- **Supabase** (Postgres + RLS + magic link) behind a repository interface, with a **local demo repository** (in-memory + localStorage) chosen automatically when Supabase is missing or down
- **ts-fsrs** (recall), **recharts** (fitness), **PostHog** (12 product events, lazy-loaded), **Vitest** (81 unit tests), **Playwright** (8 e2e flows)
- Prompts are versioned files in [`prompts/`](prompts/), one per agent

## Run locally

```bash
pnpm install
cp .env.example .env.local   # optional: everything works with no keys (mock mode)
pnpm dev                     # http://localhost:3000
```

| Command                                   | What it does                                                                            |
| ----------------------------------------- | --------------------------------------------------------------------------------------- |
| `pnpm check`                              | Typecheck, lint, Prettier, enum ↔ SQL sync, seed validity, unit tests                   |
| `pnpm test`                               | 81 Vitest unit tests (scoring engine, gym, metrics, FSRS)                               |
| `pnpm build && pnpm test:e2e`             | 8 Playwright flows on the production build, mock mode                                   |
| `E2E_LLM=fake pnpm test:e2e`              | Same flows through the real LLM code path, against a templated OpenAI-compatible server |
| `pnpm eval:classifier`, `pnpm eval:depth` | Prompt evals (expected vs got), add `--mock` to force mock mode                         |

`/dev/data` and `/dev/metrics` (dev only) show row counts, the guardrail tally and the key product metrics.

## How scoring works

Every number is a small pure function with unit tests, and every tunable lives in `lib/scoring/config.ts`. Plain-English formulas for originality, ownership, calibration (Brier), independence, the six EMA dimensions, drift, scaffolding and habit strength are in **[docs/scoring.md](docs/scoring.md)**.

## Deploy

See **[docs/deploy.md](docs/deploy.md)**: Vercel with zero required env vars (the demo just works), plus optional LLM / Supabase / PostHog keys and the migration steps.

## Known limitations

- **Real-model quality is untested.** No API key was available while building. Every LLM path was exercised end to end against a templated fake server, and mock mode uses keyword heuristics that are easier to fool than the real prompts (the mock depth judge passes some shallow answers; the mock unplugged judge doesn't check relevance).
- **Spar "streaming" is vetted-then-streamed.** Each reply is generated and passes the guardrail _before_ it's streamed word by word, so nothing unchecked reaches the user, at the cost of a slower first word.
- **Magic-link auth isn't tested against a live Supabase project.** "Delete my data" removes every app row, but deleting the auth account itself needs a service-role server function.
- **`/dev/metrics` is per user** (RLS). Cross-user numbers need PostHog or a service-role job.
- **In-memory rate limits** reset on deploy and aren't shared across serverless instances.
- **Demo data lives in one browser** (localStorage); it resets if storage is cleared.
- **The top bar loads the user's data on every page.** That's fine for the demo; real users would want a shared cache.
