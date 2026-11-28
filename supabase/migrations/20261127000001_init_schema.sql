-- Reps: core schema.
-- Enum values here MUST match types/enums.ts. `pnpm check:schema` verifies this.

-- ───────────────────────── Enums ─────────────────────────
create type public.scaffolding_level as enum ('full', 'guided', 'hints', 'challenge');
create type public.task_type as enum ('thinking', 'mechanical');
create type public.muscle as enum ('writing', 'ideation', 'understanding', 'problem_solving', 'communication', 'judgment');
create type public.task_mode as enum ('critic', 'socratic', 'stretch', 'hint_ladder', 'pass_through');
-- first_thought → sparring → comparing → owning → done.
-- skipped   = thinking task where the user hit "I'm in a hurry" and AI answered directly.
-- abandoned = user left mid-rep.
create type public.task_status as enum ('first_thought', 'sparring', 'comparing', 'owning', 'done', 'skipped', 'abandoned');
create type public.spar_role as enum ('user', 'ai');
create type public.hint_rung as enum ('nudge', 'hint', 'worked', 'reveal');

-- ───────────────────────── Tables ─────────────────────────

-- One row per auth user. Created automatically by the trigger at the bottom.
create table public.users (
  id                uuid primary key references auth.users (id) on delete cascade,
  name              text not null check (char_length(name) between 1 and 80),
  scaffolding_level public.scaffolding_level not null default 'full',
  created_at        timestamptz not null default now()
);

create table public.tasks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users (id) on delete cascade,
  raw_ask    text not null check (char_length(raw_ask) > 0),
  type       public.task_type not null,
  muscle     public.muscle,              -- null for mechanical tasks
  mode       public.task_mode not null,
  status     public.task_status not null default 'first_thought',
  created_at timestamptz not null default now(),
  constraint tasks_mechanical_is_pass_through check (type = 'thinking' or mode = 'pass_through'),
  constraint tasks_thinking_has_muscle check (type = 'mechanical' or muscle is not null)
);
create index tasks_user_created_idx on public.tasks (user_id, created_at desc);

create table public.attempts (
  id            uuid primary key default gen_random_uuid(),
  task_id       uuid not null references public.tasks (id) on delete cascade,
  text          text not null,
  confidence    smallint not null check (confidence between 0 and 100),
  depth_score   smallint check (depth_score between 0 and 3),  -- null until the depth judge runs
  seconds_spent integer not null default 0 check (seconds_spent >= 0),
  created_at    timestamptz not null default now()
);
create index attempts_task_idx on public.attempts (task_id, created_at);

create table public.spar_turns (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references public.tasks (id) on delete cascade,
  role       public.spar_role not null,
  content    text not null,
  hint_rung  public.hint_rung,           -- only on AI turns in hint_ladder mode
  created_at timestamptz not null default now(),
  constraint spar_turns_rung_only_on_ai check (hint_rung is null or role = 'ai')
);
create index spar_turns_task_idx on public.spar_turns (task_id, created_at);

create table public.comparisons (
  id              uuid primary key default gen_random_uuid(),
  task_id         uuid not null unique references public.tasks (id) on delete cascade,
  only_you        text[] not null default '{}',
  both            text[] not null default '{}',
  only_ai         text[] not null default '{}',
  originality     smallint not null check (originality between 0 and 100),
  ownership       smallint not null check (ownership between 0 and 100),
  calibration_hit boolean not null,
  final_text      text,                  -- filled on the "own it" step
  takeaway        text,
  created_at      timestamptz not null default now()
);

create table public.unplugged_reps (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.users (id) on delete cascade,
  week         date not null check (extract(isodow from week) = 1),  -- Monday of the ISO week
  prompt_id    text not null,
  answer       text not null,
  clarity      smallint check (clarity between 0 and 10),            -- null until judged
  depth        smallint check (depth between 0 and 10),
  independence smallint check (independence between 0 and 10),
  created_at   timestamptz not null default now(),
  unique (user_id, week)
);

create table public.profile_snapshots (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.users (id) on delete cascade,
  date         date not null,
  autonomy     smallint not null check (autonomy between 0 and 100),
  depth        smallint not null check (depth between 0 and 100),
  originality  smallint not null check (originality between 0 and 100),
  verification smallint not null check (verification between 0 and 100),
  calibration  smallint not null check (calibration between 0 and 100),
  retention    smallint not null check (retention between 0 and 100),
  drift        smallint not null check (drift between 0 and 100),   -- higher = drifting towards AI-first
  unique (user_id, date)
);

create table public.recall_cards (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users (id) on delete cascade,
  task_id    uuid references public.tasks (id) on delete set null,
  front      text not null,
  back       text not null,
  -- FSRS scheduler state: due, stability, difficulty, elapsed_days, scheduled_days,
  -- reps, lapses, state, last_review. Shape is validated by FsrsStateSchema in types/db.ts.
  fsrs_state jsonb not null,
  created_at timestamptz not null default now(),
  constraint recall_cards_fsrs_has_due check (fsrs_state ? 'due')
);
create index recall_cards_user_idx on public.recall_cards (user_id);

-- ───────────────────────── New-user trigger ─────────────────────────
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(new.email, '@', 1), 'friend')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
