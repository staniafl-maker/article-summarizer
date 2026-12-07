-- New Supabase projects do not grant API roles access to new tables automatically.
-- Visitors (anon/authenticated): read only.
grant select on public.summaries to anon, authenticated;
-- The server (service_role, secret key): read and add rows.
grant select, insert on public.summaries to service_role;
