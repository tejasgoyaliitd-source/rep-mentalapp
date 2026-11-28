-- Reps: row level security. A signed-in user can only see and change their own rows.
-- `(select auth.uid())` is wrapped in a subselect so Postgres evaluates it once per query.

alter table public.users             enable row level security;
alter table public.tasks             enable row level security;
alter table public.attempts          enable row level security;
alter table public.spar_turns        enable row level security;
alter table public.comparisons       enable row level security;
alter table public.unplugged_reps    enable row level security;
alter table public.profile_snapshots enable row level security;
alter table public.recall_cards      enable row level security;

-- users: read + update yourself. Rows are created by the auth trigger, never deleted by clients.
create policy "users: read own" on public.users
  for select to authenticated using (id = (select auth.uid()));
create policy "users: update own" on public.users
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Tables with a user_id column.
create policy "tasks: own rows" on public.tasks
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "unplugged_reps: own rows" on public.unplugged_reps
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "profile_snapshots: own rows" on public.profile_snapshots
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "recall_cards: own rows" on public.recall_cards
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      task_id is null
      or exists (select 1 from public.tasks t where t.id = task_id and t.user_id = (select auth.uid()))
    )
  );

-- Child tables: ownership goes through the parent task.
create policy "attempts: via own task" on public.attempts
  for all to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_id and t.user_id = (select auth.uid())))
  with check (exists (select 1 from public.tasks t where t.id = task_id and t.user_id = (select auth.uid())));

create policy "spar_turns: via own task" on public.spar_turns
  for all to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_id and t.user_id = (select auth.uid())))
  with check (exists (select 1 from public.tasks t where t.id = task_id and t.user_id = (select auth.uid())));

create policy "comparisons: via own task" on public.comparisons
  for all to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_id and t.user_id = (select auth.uid())))
  with check (exists (select 1 from public.tasks t where t.id = task_id and t.user_id = (select auth.uid())));
