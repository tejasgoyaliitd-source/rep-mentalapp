-- Reps: store what the First thought screen needs, and classifier overrides for tuning.

alter table public.tasks
  -- The task-shaped ask from the classifier ("Write your 3 ideas first"). Null for mechanical.
  add column first_thought_prompt text,
  -- Set when the user disagreed with the classifier. Query these to tune prompts/classifier.*.md.
  add column override text check (override in ('to_mechanical', 'to_thinking'));

create index tasks_override_idx on public.tasks (override) where override is not null;
