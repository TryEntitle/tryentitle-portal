begin;
create table public.crm_leads (
 id uuid primary key default gen_random_uuid(),
 company text not null check (length(trim(company)) between 1 and 200),
 contact text not null default '',
 email text not null default '',
 source text not null default '',
 stage text not null default 'New lead' check (stage in ('New lead','Contacted','Discovery','Proposal','Negotiation','Won','Lost')),
 value numeric(12,2) not null default 0 check (value >= 0),
 notes text not null default '',
 follow_up date,
 created_at timestamptz not null default now()
);
alter table public.crm_leads enable row level security;
revoke all on public.crm_leads from public, anon, authenticated;
grant select, insert, update on public.crm_leads to authenticated;
grant all on public.crm_leads to service_role;
create policy crm_read on public.crm_leads for select to authenticated using ((select public.is_admin()));
create policy crm_insert on public.crm_leads for insert to authenticated with check ((select public.is_admin()));
create policy crm_update on public.crm_leads for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create index crm_leads_created_idx on public.crm_leads(created_at desc);
create index crm_leads_follow_up_idx on public.crm_leads(follow_up);
commit;
