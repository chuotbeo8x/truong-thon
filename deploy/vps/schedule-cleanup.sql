-- Runs purge_deleted_groups() every night at 03:00 (server time, UTC),
-- so groups deleted more than 30 days ago are removed for good.
-- Usage: docker exec -i supabase-db psql -h localhost -U postgres -d postgres < deploy/vps/schedule-cleanup.sql
create extension if not exists pg_cron;
select cron.schedule('truongthon-purge-deleted-groups', '0 3 * * *', $$select public.purge_deleted_groups()$$);
