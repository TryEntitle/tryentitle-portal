-- Notes and whiteboards shared by the admin team. Safe to re-run.
begin;

create schema if not exists private;
create or replace function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = clock_timestamp();
  return new;
end $$;
revoke all on function private.touch_updated_at() from public, anon, authenticated;

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 200),
  body text not null default '' check (length(body) <= 50000),
  company text not null default '' check (length(company) <= 200),
  category text not null default 'General' check (category in ('Meeting notes','General','Research','Internal')),
  author_id uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.whiteboards (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 200),
  company text not null default '' check (length(company) <= 200),
  template text not null default '' check (length(template) <= 100),
  scene jsonb not null default '{"nodes":[],"edges":[]}'::jsonb check (jsonb_typeof(scene) = 'object' and length(scene::text) <= 1000000),
  favorite boolean not null default false,
  archived boolean not null default false,
  author_id uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.notes enable row level security;
alter table public.whiteboards enable row level security;
revoke all on public.notes, public.whiteboards from public, anon, authenticated;
grant select, delete on public.notes, public.whiteboards to authenticated;
-- author_id and the timestamps are set by the database, never by the client.
grant insert (title, body, company, category), update (title, body, company, category) on public.notes to authenticated;
grant insert (title, company, template, scene), update (title, scene, favorite, archived) on public.whiteboards to authenticated;

drop policy if exists notes_admin on public.notes;
create policy notes_admin on public.notes for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists whiteboards_admin on public.whiteboards;
create policy whiteboards_admin on public.whiteboards for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create index if not exists notes_updated_idx on public.notes(updated_at desc);
create index if not exists whiteboards_updated_idx on public.whiteboards(updated_at desc);

drop trigger if exists notes_touch on public.notes;
create trigger notes_touch before update on public.notes
  for each row execute function private.touch_updated_at();
drop trigger if exists whiteboards_touch on public.whiteboards;
create trigger whiteboards_touch before update on public.whiteboards
  for each row execute function private.touch_updated_at();

commit;
