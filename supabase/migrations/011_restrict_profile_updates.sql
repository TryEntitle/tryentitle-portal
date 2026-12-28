begin;
-- Preserve ordinary profile editing while reserving identity and role changes
-- for trusted server-side operations.
revoke update on table public.profiles from public, anon, authenticated;
revoke update (id, role, email, created_at) on table public.profiles from public, anon, authenticated;
grant update (full_name, company, phone, onboarding_completed_at) on table public.profiles to authenticated;
grant select, update on table public.profiles to service_role;
commit;
