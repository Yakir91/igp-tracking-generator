-- Tracking app: groups (a club, friends) and laid tracks shared with them.
-- Run once in Supabase, after schema.sql: SQL Editor -> New query -> paste -> Run.
--
-- A group is made by one person and joined by a link (its id is long and random).
-- When a track is saved, the person picks who sees it for 24 hours: their groups, and/or everyone nearby.
-- Others see only the line, the first name of the person who laid it and when it was laid
-- (no articles, no notes). After 24 hours it no longer shows to anyone but its owner.

create table if not exists public.groups (
  id text primary key check (id ~ '^[A-Za-z0-9]{12,32}$'),
  name text not null check (length(name) between 1 and 60),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id text not null references public.groups(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text check (length(name) <= 60),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table if not exists public.shared_tracks (
  id text primary key check (length(id) between 8 and 80),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  owner_name text check (length(owner_name) <= 60),
  groups text[] not null default '{}',
  public boolean not null default false,
  line jsonb not null check (jsonb_typeof(line) = 'array' and pg_column_size(line) < 200000),
  -- the box around the line, to find the tracks near a place
  min_lat double precision not null, max_lat double precision not null,
  min_lng double precision not null, max_lng double precision not null,
  laid_at timestamptz not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (expires_at <= laid_at + interval '25 hours')
);
create index if not exists shared_tracks_where on public.shared_tracks (expires_at, min_lat, max_lat, min_lng, max_lng);

alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.shared_tracks enable row level security;

-- the groups the signed-in person is in
create or replace function public.my_groups() returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(group_id), '{}') from public.group_members where user_id = (select auth.uid());
$$;

drop policy if exists "members see their groups" on public.groups;
create policy "members see their groups" on public.groups for select to authenticated using (id = any(public.my_groups()) or owner = (select auth.uid()));
drop policy if exists "make a group" on public.groups;
create policy "make a group" on public.groups for insert to authenticated with check (owner = (select auth.uid()));
drop policy if exists "owner renames group" on public.groups;
create policy "owner renames group" on public.groups for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
drop policy if exists "owner deletes group" on public.groups;
create policy "owner deletes group" on public.groups for delete to authenticated using (owner = (select auth.uid()));

drop policy if exists "members see each other" on public.group_members;
create policy "members see each other" on public.group_members for select to authenticated using (group_id = any(public.my_groups()));
drop policy if exists "leave a group" on public.group_members;
create policy "leave a group" on public.group_members for delete to authenticated
  using (user_id = (select auth.uid()) or exists (select 1 from public.groups g where g.id = group_id and g.owner = (select auth.uid())));

drop policy if exists "see shared tracks" on public.shared_tracks;
create policy "see shared tracks" on public.shared_tracks for select to authenticated using (
  owner = (select auth.uid())
  or (expires_at > now() and (public or groups && public.my_groups())));
drop policy if exists "share own track" on public.shared_tracks;
create policy "share own track" on public.shared_tracks for insert to authenticated
  with check (owner = (select auth.uid()) and groups <@ public.my_groups());
drop policy if exists "change own track" on public.shared_tracks;
create policy "change own track" on public.shared_tracks for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()) and groups <@ public.my_groups());
drop policy if exists "remove own track" on public.shared_tracks;
create policy "remove own track" on public.shared_tracks for delete to authenticated using (owner = (select auth.uid()));

-- a group's name, for the invitation, before joining
create or replace function public.group_peek(p_id text) returns text
language sql stable security definer set search_path = '' as $$
  select name from public.groups where id = p_id;
$$;
-- joining by the link
create or replace function public.group_join(p_id text, p_name text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or not exists (select 1 from public.groups where id = p_id) then return false; end if;
  insert into public.group_members (group_id, user_id, name) values (p_id, (select auth.uid()), left(p_name, 60))
    on conflict (group_id, user_id) do update set name = excluded.name;
  return true;
end $$;

revoke all on function public.group_peek(text) from public, anon;
revoke all on function public.group_join(text, text) from public, anon;
revoke all on function public.my_groups() from public, anon;
grant execute on function public.group_peek(text) to authenticated;
grant execute on function public.group_join(text, text) to authenticated;
grant execute on function public.my_groups() to authenticated;
