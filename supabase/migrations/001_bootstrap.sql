-- Bootstrap: profiles, orders and the helpers every later migration builds on.
--
-- Without this file supabase/migrations/ cannot build a database from scratch:
-- 002_order_amount.sql alters public.orders, 003_profile_email_joined.sql
-- alters public.profiles, and every admin-gated policy from 004 onwards calls
-- public.is_admin() -- none of which any migration created.
--
-- Numbered 001 deliberately: a bootstrap has to sort before 002 to be of any
-- use. It creates the original column sets only -- 002, 003, 007
-- and 009 still add amount, email, created_at, full_name, phone and
-- onboarding_completed_at on top, in that order.
--
-- Every statement is guarded, so applying this to the existing production
-- database is a no-op.

begin;

-- 1. Profiles with roles
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  role text not null default 'customer' check (role in ('admin','customer')),
  company text
);
alter table public.profiles enable row level security;

drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles
  for select using (auth.uid() = id);

-- 2. Auto-create a profile for every new user.
-- Same body as 003_profile_email_joined.sql, which adds the email and
-- created_at columns. Keep them identical: running this file on an existing
-- database must not stop new signups from being saved with their email.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, created_at) values (new.id, new.email, new.created_at);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. Admin helper used by RLS policies.
-- Depended on by 12 policies across 004, 005, 006 and the three CRM
-- migrations, plus prevent_role_self_escalation() in 007.
create or replace function public.is_admin() returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- 4. Admins can read all profiles (so /admin can list customers)
drop policy if exists "admin reads all profiles" on public.profiles;
create policy "admin reads all profiles" on public.profiles
  for select using (public.is_admin());

-- 5. Customer data table. 002_order_amount.sql adds the amount column.
create table if not exists public.orders (
  id bigint generated always as identity primary key,
  customer_id uuid not null references auth.users on delete cascade,
  title text,
  status text default 'new',
  created_at timestamptz default now()
);
alter table public.orders enable row level security;

drop policy if exists "customers see own, admin sees all" on public.orders;
create policy "customers see own, admin sees all" on public.orders
  for select using (customer_id = auth.uid() or public.is_admin());

commit;
