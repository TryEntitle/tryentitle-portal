begin;
create table if not exists public.inbox_reads (
 user_id uuid not null references auth.users(id) on delete cascade,
 item_id text not null check (length(item_id) between 1 and 150),
 read_at timestamptz not null default now(),
 primary key(user_id,item_id)
);
alter table public.inbox_reads enable row level security;
revoke all on public.inbox_reads from public, anon, authenticated;
grant select,insert,update,delete on public.inbox_reads to authenticated;
drop policy if exists inbox_own_read on public.inbox_reads;
create policy inbox_own_read on public.inbox_reads for select to authenticated using ((select auth.uid())=user_id and (select public.is_admin()));
drop policy if exists inbox_own_insert on public.inbox_reads;
create policy inbox_own_insert on public.inbox_reads for insert to authenticated with check ((select auth.uid())=user_id and (select public.is_admin()));
drop policy if exists inbox_own_update on public.inbox_reads;
create policy inbox_own_update on public.inbox_reads for update to authenticated using ((select auth.uid())=user_id and (select public.is_admin())) with check ((select auth.uid())=user_id and (select public.is_admin()));
drop policy if exists inbox_own_delete on public.inbox_reads;
create policy inbox_own_delete on public.inbox_reads for delete to authenticated using ((select auth.uid())=user_id and (select public.is_admin()));
commit;
