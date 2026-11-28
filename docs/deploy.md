# Deploying Reps

Reps works with **zero** backend: with no env vars at all, the live URL runs the demo (Tejas) in the visitor's browser, and every AI feature uses the built-in mock. Add keys to turn on real AI, real accounts and analytics. Because of that, **the demo keeps working even if Supabase is down**: mode resolution falls back to the demo on any Supabase error (`lib/db/mode.ts`).

## 1. Vercel (≈5 minutes)

1. Push this folder to GitHub (if `reps/` sits inside a bigger repo, that's fine; see step 3).
2. In Vercel: **Add New → Project → Import** the repo.
3. **Root directory:** `reps` (if the repo root is the parent folder). Framework preset: Next.js. Build command / output: defaults. Install command: `pnpm install`.
4. Environment variables (all optional; add what you have):

| Variable                                                                    | Needed for                                                                                       |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL_SMALL`, `LLM_MODEL_LARGE`         | Real AI (classifier, judges, spar, answers). Any OpenAI-compatible endpoint; see `.env.example`. |
| `EMBEDDINGS_API_KEY`, `EMBEDDINGS_MODEL` (+ optional `EMBEDDINGS_BASE_URL`) | Real embeddings for originality (otherwise a local hashed vector is used).                       |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`                 | Real accounts (magic link).                                                                      |
| `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`                       | Product analytics.                                                                               |

5. Deploy. The URL works immediately in demo mode.

Or from a terminal: `pnpm dlx vercel login`, then `pnpm dlx vercel --prod` inside `reps/`.

## 2. Supabase (optional, for real users)

1. Create a project at supabase.com. Copy the **Project URL** and **anon public key** into the Vercel env vars above.
2. Run the migrations, in order. Either:
   - **CLI** (inside `reps/`):
     ```bash
     pnpm dlx supabase login
     pnpm dlx supabase init      # only creates supabase/config.toml; migrations are kept
     pnpm dlx supabase link --project-ref <your-project-ref>
     pnpm dlx supabase db push
     ```
   - **Dashboard:** SQL Editor → run each file in `supabase/migrations/` in filename order (5 files).
3. **Authentication → URL configuration:** set _Site URL_ to your Vercel URL and add `https://<your-domain>/auth/callback` to _Redirect URLs_.
4. Redeploy on Vercel so the `NEXT_PUBLIC_*` values are baked into the client bundle.

## 3. Check it

- Open the URL in a private window → landing → **Try the demo as Tejas** → the gym shows 3 weeks of history.
- `/dev/data` and `/dev/metrics` 404 in production (by design).
- With LLM keys set, the classify response no longer says `"mock": true`: `curl -X POST https://<url>/api/classify -H 'content-type: application/json' -d '{"ask":"write my sop intro"}'`.
