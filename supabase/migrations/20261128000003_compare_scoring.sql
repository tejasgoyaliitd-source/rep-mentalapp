-- Reps: what the You vs AI screen and the scoring engine need.

alter table public.comparisons
  -- The blind AI baseline (generated from the ask alone). Kept so ownership can check
  -- whether the final text copies the "only AI" column.
  add column baseline_points text[] not null default '{}',
  -- Final judge: 0–3 strength of the final take, and strong = score >= 2 (or correct, for problems).
  add column final_score smallint check (final_score between 0 and 3),
  add column final_strong boolean,
  -- Verification: did the user push back on / question the AI at least once while sparring.
  add column pushed_back boolean;

-- Drift is now "4-week minus 12-week autonomy": it can be negative.
alter table public.profile_snapshots drop constraint if exists profile_snapshots_drift_check;
alter table public.profile_snapshots
  add constraint profile_snapshots_drift_check check (drift between -100 and 100);

-- Unplugged reps are judged 1–5 (was 0–10).
alter table public.unplugged_reps drop constraint if exists unplugged_reps_clarity_check;
alter table public.unplugged_reps drop constraint if exists unplugged_reps_depth_check;
alter table public.unplugged_reps drop constraint if exists unplugged_reps_independence_check;
alter table public.unplugged_reps
  add constraint unplugged_reps_clarity_check check (clarity between 1 and 5),
  add constraint unplugged_reps_depth_check check (depth between 1 and 5),
  add constraint unplugged_reps_independence_check check (independence between 1 and 5),
  add column feedback text;

-- Privacy: real users keep only scores by default (see docs/scoring.md → Privacy).
alter table public.users add column keep_full_text boolean not null default false;
