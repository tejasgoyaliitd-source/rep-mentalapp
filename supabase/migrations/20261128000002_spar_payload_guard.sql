-- Reps: structured spar responses + guardrail audit trail.

alter table public.spar_turns
  -- Structured parts of an AI turn (critic weak_lines + scores, stretch idea cards, ...).
  -- `content` keeps the plain-text message so turns stay readable without it.
  add column payload jsonb,
  -- Guardrail report for AI turns: which checks ran, any violations, whether it was regenerated.
  -- Null on user turns and on turns that predate the guardrail.
  add column guard jsonb;

create index spar_turns_guard_violation_idx on public.spar_turns ((guard ->> 'outcome'))
  where guard is not null;
