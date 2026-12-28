begin;
create table public.crm_activity (
 id uuid primary key default gen_random_uuid(),
 lead_id uuid not null references public.crm_leads(id),
 actor_id uuid,
 event text not null,
 created_at timestamptz not null default now()
);
alter table public.crm_activity enable row level security;
revoke all on public.crm_activity from public, anon, authenticated;
grant select on public.crm_activity to authenticated;
grant all on public.crm_activity to service_role;
create policy crm_activity_read on public.crm_activity for select to authenticated using ((select public.is_admin()));
create index crm_activity_recent on public.crm_activity(created_at desc);
create index crm_activity_lead on public.crm_activity(lead_id);
create schema if not exists private;
create function private.crm_record_activity() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 insert into public.crm_activity(lead_id,actor_id,event) values(new.id,auth.uid(),case when TG_OP='INSERT' then 'Lead created' when old.stage is distinct from new.stage then 'Stage changed to '||new.stage when old.follow_up is not null and new.follow_up is null then 'Follow-up cleared' else 'Lead updated' end);
 return new;
end;
$$;
revoke all on function private.crm_record_activity() from public, anon, authenticated;
create trigger crm_activity_log after insert or update on public.crm_leads for each row execute function private.crm_record_activity();
commit;