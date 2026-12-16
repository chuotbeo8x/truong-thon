-- Run: tools/test-db.sh. Checks for supabase/migrations/20261216000000_meter_template_initial_readings.sql.
\set ON_ERROR_STOP 1
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;

insert into auth.users values
  ('00000000-0000-0000-0000-0000000000d1', 'meter-leader@example.com');

create function pg_temp.act_as(p_user text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_user, ''), false);
  if p_user is null then set role anon; else set role authenticated; end if;
end; $$;

create function pg_temp.check(p_ok boolean, p_what text) returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then raise exception 'FAILED: %', p_what; end if;
  raise notice 'ok: %', p_what;
end; $$;

\set ML '00000000-0000-0000-0000-0000000000d1'

select pg_temp.act_as(:'ML');
select id as mgid from public.create_group('Tổ chỉ số', '', 'CS', null, null, null, 'Trưởng CS') \gset
update public.groups set household_notice_at = now() where id = :'mgid';
insert into public.households (group_id, house_no) values (:'mgid', '1') returning id as mh1 \gset
insert into public.households (group_id, house_no) values (:'mgid', '2') returning id as mh2 \gset
insert into public.households (group_id, house_no) values (:'mgid', '3') returning id as mh3 \gset

insert into public.meter_templates (group_id, name, unit, charges, initial_readings, created_by)
values (
  :'mgid',
  'Tiền nước',
  'khối',
  '[]'::jsonb,
  jsonb_build_object(:'mh1', 100, :'mh2', 250),
  auth.uid()
) returning id as mtid \gset

-- Month 1: configured houses pre-fill prev from initial_readings; unconfigured house starts null.
select public.create_meter_month(:'mtid', 'Tiền nước tháng 1/2027') as mc1 \gset
select pg_temp.check(
  (select prev from public.meter_readings where collection_id = :'mc1' and household_id = :'mh1') = 100
  and (select curr from public.meter_readings where collection_id = :'mc1' and household_id = :'mh1') is null,
  'month 1 uses initial_readings as prev for h1'
);
select pg_temp.check(
  (select prev from public.meter_readings where collection_id = :'mc1' and household_id = :'mh2') = 250,
  'month 1 uses initial_readings as prev for h2'
);
select pg_temp.check(
  (select prev from public.meter_readings where collection_id = :'mc1' and household_id = :'mh3') is null,
  'month 1 leaves h3 prev null when omitted from initial_readings'
);

-- Record curr for h1 (125), leave h2 unread (prev stays 250), add new house h4 with initial reading in template.
update public.meter_readings set curr = 125 where collection_id = :'mc1' and household_id = :'mh1';
insert into public.households (group_id, house_no) values (:'mgid', '4') returning id as mh4 \gset
update public.meter_templates
set initial_readings = initial_readings || jsonb_build_object(:'mh4', 50)
where id = :'mtid';

-- Month 2: h1 gets 125 (from m1.curr), h2 keeps 250 (from m1.prev), h3 stays null, new h4 gets 50 (from initial_readings).
select public.create_meter_month(:'mtid', 'Tiền nước tháng 2/2027') as mc2 \gset
select pg_temp.check(
  (select prev from public.meter_readings where collection_id = :'mc2' and household_id = :'mh1') = 125,
  'month 2 carries forward h1 curr'
);
select pg_temp.check(
  (select prev from public.meter_readings where collection_id = :'mc2' and household_id = :'mh2') = 250,
  'month 2 keeps h2 prev when month 1 curr was null'
);
select pg_temp.check(
  (select prev from public.meter_readings where collection_id = :'mc2' and household_id = :'mh3') is null,
  'month 2 leaves h3 null'
);
select pg_temp.check(
  (select prev from public.meter_readings where collection_id = :'mc2' and household_id = :'mh4') = 50,
  'month 2 falls back to initial_readings for newly added house h4'
);

\echo 'METER INITIAL READINGS CHECKS PASSED'
