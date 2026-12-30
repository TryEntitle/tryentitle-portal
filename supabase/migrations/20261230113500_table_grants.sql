-- These tables have RLS policies but no table privileges for authenticated,
-- so every query fails with 42501 before RLS is evaluated. Grant only the
-- operations the app performs; existing policies still decide which rows.
begin;

grant select on table public.orders to authenticated;
grant select on table public.payouts to authenticated;
grant select, insert on table public.messages to authenticated;
grant select, insert, update on table public.products to authenticated;
grant select, insert, update on table public.notification_prefs to authenticated;

commit;
