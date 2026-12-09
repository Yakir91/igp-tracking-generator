-- Tracking app: accounts and saved data.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
--
-- The phone keeps the main copy; these tables are each user's synced copy.
-- Every row belongs to one user (user_id) and row level security lets a signed-in user
-- read and write only their own rows. Nothing here is readable without signing in.

-- who the user is (filled from Google at first sign-in)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

-- one row per synced item: a field track, a trial, settings
--   kind: 'field_track' | 'trial' | 'settings'
--   item_id: the id the app uses on the phone (a track id, 'current' for the open trial)
--   data: the item as the app stores it
--   deleted: true once deleted on any device, so other devices remove it too
create table if not exists public.items (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  kind text not null check (kind in ('field_track','trial','settings')),
  item_id text not null check (length(item_id) between 1 and 80),
  data jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, item_id)
);
create index if not exists items_user_updated on public.items (user_id, updated_at);

alter table public.profiles enable row level security;
alter table public.items enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "own items" on public.items;
create policy "own items" on public.items
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- keep a single item within a sane size (a long FH3 track with runs is well under this)
alter table public.items drop constraint if exists items_size;
alter table public.items add constraint items_size check (pg_column_size(data) < 2000000);

-- a profile row for every new account
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email,'@',1)))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- the server clock decides "last changed", so phones with a wrong clock still sync in order
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists items_touch on public.items;
create trigger items_touch before insert or update on public.items
  for each row execute function public.touch_updated_at();
