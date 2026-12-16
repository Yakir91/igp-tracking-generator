-- Tracking app: live trials, shared between the organiser and the track layers.
-- Run once in Supabase, after schema.sql: SQL Editor -> New query -> paste -> Run.
--
-- The organiser starts a live trial from the trial manager. That makes one row here with the trial's
-- layout (state) and the times recorded so far (actuals). The organiser sends the link; whoever opens it
-- while signed in joins the trial (live_members) and from then on can read it and record times in it.
-- Only the organiser changes the layout. Anyone in the trial records times, one track at a time,
-- through live_mark(), so two layers who finish at the same moment never overwrite each other.

create table if not exists public.live_trials (
  id text primary key check (id ~ '^[A-Za-z0-9]{12,32}$'),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text check (length(title) <= 200),
  state jsonb not null,
  state_v integer not null default 1,
  actuals jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.live_trials drop constraint if exists live_trials_size;
alter table public.live_trials add constraint live_trials_size check (pg_column_size(state) < 3000000 and pg_column_size(actuals) < 500000);

create table if not exists public.live_members (
  trial_id text not null references public.live_trials(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (trial_id, user_id)
);

alter table public.live_trials enable row level security;
alter table public.live_members enable row level security;

-- the organiser and the people who joined can read the trial
create or replace function public.live_can_read(p_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.live_trials t where t.id = p_id and t.owner = (select auth.uid()))
      or exists (select 1 from public.live_members m where m.trial_id = p_id and m.user_id = (select auth.uid()));
$$;

drop policy if exists "read live trial" on public.live_trials;
create policy "read live trial" on public.live_trials for select to authenticated using (public.live_can_read(id));
drop policy if exists "start live trial" on public.live_trials;
create policy "start live trial" on public.live_trials for insert to authenticated with check (owner = (select auth.uid()));
drop policy if exists "organiser changes layout" on public.live_trials;
create policy "organiser changes layout" on public.live_trials for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
drop policy if exists "organiser ends live trial" on public.live_trials;
create policy "organiser ends live trial" on public.live_trials for delete to authenticated using (owner = (select auth.uid()));

drop policy if exists "see own membership" on public.live_members;
create policy "see own membership" on public.live_members for select to authenticated using (user_id = (select auth.uid()));

-- joining: the link carries the trial's id (long and random); knowing it is what lets a signed-in person in
create or replace function public.live_join(p_id text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then return false; end if;
  if not exists (select 1 from public.live_trials where id = p_id) then return false; end if;
  insert into public.live_members (trial_id, user_id) values (p_id, (select auth.uid())) on conflict do nothing;
  return true;
end $$;

-- record the times of one track: p_rec replaces that track's record (null removes it).
-- p_track '*' with p_rec an object replaces all records (the organiser clearing the day).
create or replace function public.live_mark(p_id text, p_track text, p_rec jsonb) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare t timestamptz;
begin
  if not public.live_can_read(p_id) then raise exception 'not in this trial'; end if;
  if p_track = '*' then
    if not exists (select 1 from public.live_trials where id = p_id and owner = (select auth.uid())) then raise exception 'organiser only'; end if;
    update public.live_trials set actuals = coalesce(p_rec, '{}'::jsonb), updated_at = now() where id = p_id returning updated_at into t;
  elsif p_rec is null or p_rec = '{}'::jsonb then
    update public.live_trials set actuals = actuals - p_track, updated_at = now() where id = p_id returning updated_at into t;
  else
    update public.live_trials set actuals = jsonb_set(actuals, array[p_track], jsonb_strip_nulls(p_rec)), updated_at = now() where id = p_id returning updated_at into t;
  end if;
  return t;
end $$;

revoke all on function public.live_join(text) from public, anon;
revoke all on function public.live_mark(text, text, jsonb) from public, anon;
grant execute on function public.live_join(text) to authenticated;
grant execute on function public.live_mark(text, text, jsonb) to authenticated;
grant execute on function public.live_can_read(text) to authenticated;
