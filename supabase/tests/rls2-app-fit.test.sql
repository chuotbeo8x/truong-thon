-- Run: tools/test-db.sh. Checks for supabase/migrations/20261213000000_fit_app.sql.
\set ON_ERROR_STOP 1
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;

insert into auth.users values
  ('00000000-0000-0000-0000-0000000000a1', 'leader2@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'helper2@example.com');

create function pg_temp.act_as(p_user text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_user, ''), false);
  if p_user is null then set role anon; else set role authenticated; end if;
end; $$;

create function pg_temp.expect_error(p_sql text, p_contains text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'expected an error containing % but the statement ran: %', p_contains, p_sql;
exception when others then
  if sqlerrm not like '%' || p_contains || '%' then
    raise exception 'expected % but got: %', p_contains, sqlerrm;
  end if;
end; $$;

create function pg_temp.check(p_ok boolean, p_what text) returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then raise exception 'FAILED: %', p_what; end if;
  raise notice 'ok: %', p_what;
end; $$;

\set L '00000000-0000-0000-0000-0000000000a1'
\set H '00000000-0000-0000-0000-0000000000b1'

select pg_temp.act_as(:'L');
select id as gid, slug from public.create_group('Tổ thử', '', 'TT', null, null, null, 'Tổ trưởng') \gset
update public.groups set household_notice_at = now() where id = :'gid';
insert into public.households (group_id, house_no, phone) values (:'gid', '5', '0912345678') returning id as h5 \gset
insert into public.invitations (group_id, kind, created_by) values (:'gid', 'helper', auth.uid()) returning token as inv \gset
select pg_temp.act_as(:'H');
select public.accept_invitation(:'inv', 'Thủ quỹ');

-- Spending belongs to the fund, not to a collection.
insert into public.expenses (group_id, amount, note, recorded_by) values (:'gid', 50000, 'Mua chổi', auth.uid())
returning id as eid \gset
select pg_temp.check((select collection_id is null from public.expenses where id = :'eid'), 'spending needs no collection');
update public.expenses set photo_paths = array[:'gid' || '/' || :'eid' || '/a.jpg'] where id = :'eid';
select pg_temp.check((select edit_count = 0 from public.expenses where id = :'eid'), 'adding a receipt photo is not an edit');
select pg_temp.check((select count(*) = 1 from public.audit_log where entity_id = :'eid'), 'a photo leaves no extra trail line');

-- A helper takes back a payment and an in-person mark.
insert into public.collections (group_id, name, kind, fixed_amount, created_by)
values (:'gid', 'Quỹ', 'fixed', 100000, auth.uid()) returning id as cid \gset
insert into public.payments (group_id, collection_id, household_id, amount, method, recorded_by)
values (:'gid', :'cid', :'h5', 100000, 'cash', auth.uid()) returning id as pid \gset
delete from public.payments where id = :'pid';
select pg_temp.check((select count(*) = 0 from public.payments where id = :'pid'), 'a helper takes back a payment');
insert into public.notices (group_id, title, needs_ack, posted_by) values (:'gid', 'Họp', true, auth.uid()) returning id as nid \gset
insert into public.acknowledgements (group_id, notice_id, household_id, method, recorded_by)
values (:'gid', :'nid', :'h5', 'in_person', auth.uid());
delete from public.acknowledgements where notice_id = :'nid';
select pg_temp.check((select count(*) = 0 from public.acknowledgements where notice_id = :'nid'), 'a helper takes back a told-in-person mark');

-- Deleting a house that paid into a locked collection keeps the payment; Undo links it again.
insert into public.payments (group_id, collection_id, household_id, amount, method, recorded_by)
values (:'gid', :'cid', :'h5', 100000, 'cash', auth.uid()) returning id as pid \gset
insert into public.households (group_id, house_no) values (:'gid', '6') returning id as h6 \gset
insert into public.exemptions (group_id, collection_id, household_id, marked_by) values (:'gid', :'cid', :'h6', auth.uid());
update public.collections set locked_at = now() where id = :'cid';
select pg_temp.act_as(:'L');
select pg_temp.expect_error(format($q$update public.payments set amount = 1000 where id = %L$q$, :'pid'), 'collection_locked');
delete from public.households where id = :'h5';
select pg_temp.check((select household_id is null and house_no = '5' from public.payments where id = :'pid'),
  'a deleted house keeps its payment in a locked collection');
select pg_temp.check((select edit_count = 0 from public.payments where id = :'pid'), 'unlinking a house is not an edit');
delete from public.households where id = :'h6';
select pg_temp.check((select count(*) = 0 from public.exemptions where collection_id = :'cid'), 'an exempt house can be deleted from a locked collection');
select pg_temp.act_as(:'H');
select pg_temp.expect_error(format($q$select public.restore_household(%L, %L, '5', '', '0912345678', null, '')$q$, :'gid', :'h5'), 'leader_only');
select pg_temp.act_as(:'L');
select public.restore_household(:'gid', :'h5', '5', '', '0912345678', null, '');
select pg_temp.check((select household_id = :'h5' from public.payments where id = :'pid'), 'Undo links the payment to the house again');

-- Deleted groups and putting a helper back.
delete from public.group_members where group_id = :'gid' and user_id = :'H';
select pg_temp.act_as(:'H');
select pg_temp.expect_error(format($q$select public.restore_helper(%L, %L, 'x')$q$, :'gid', :'H'), 'leader_only');
select pg_temp.act_as(:'L');
select public.restore_helper(:'gid', :'H', 'Thủ quỹ');
select pg_temp.check((select display_name = 'Thủ quỹ' from public.group_members where group_id = :'gid' and user_id = :'H'),
  'the leader puts a removed helper back');
select pg_temp.expect_error(format($q$select public.restore_helper(%L, %L, 'x')$q$, :'gid', :'L'), 'not_a_helper');
select public.delete_group(:'gid', 'Tổ thử');
select pg_temp.check((select jsonb_array_length(public.my_deleted_groups()) = 1), 'the leader sees the deleted group');
select pg_temp.act_as(:'H');
select pg_temp.check((select jsonb_array_length(public.my_deleted_groups()) = 0), 'a helper does not');
select pg_temp.act_as(:'L');
select public.restore_group(:'gid');

-- Public page lists spending once, with house numbers only.
select pg_temp.act_as(null);
select pg_temp.check((select jsonb_array_length(public.public_group(:'slug') -> 'expenses') = 1), 'public page lists the spending');
select pg_temp.check(not (public.public_group(:'slug')::text like '%0912345678%'), 'public page shows no phone');
select pg_temp.expect_error($q$select public.my_deleted_groups()$q$, 'permission denied');

-- Removing a whole group goes through even with a locked collection.
reset role;
update public.groups set deleted_at = now() - interval '31 days' where id = :'gid';
select public.purge_deleted_groups();
select pg_temp.check((select count(*) = 0 from public.groups where id = :'gid'), 'an old deleted group is removed with its locked collection');

\echo APP FIT CHECKS PASSED
