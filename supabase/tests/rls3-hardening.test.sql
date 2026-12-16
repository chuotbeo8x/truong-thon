-- Run: tools/test-db.sh. Checks for supabase/migrations/20261215000000_harden_rls_and_rpcs.sql.
\set ON_ERROR_STOP 1
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;
grant select, insert, delete on storage.objects to authenticated;

insert into auth.users values
  ('00000000-0000-0000-0000-0000000000c1', 'victim-leader@example.com'),
  ('00000000-0000-0000-0000-0000000000c2', 'victim-helper@example.com'),
  ('00000000-0000-0000-0000-0000000000c3', 'attacker@example.com');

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

\set VL '00000000-0000-0000-0000-0000000000c1'
\set VH '00000000-0000-0000-0000-0000000000c2'
\set AT '00000000-0000-0000-0000-0000000000c3'

-- Set up victim group + helper + attacker's own group.
select pg_temp.act_as(:'VL');
select id as vgid, slug as vslug from public.create_group('Tổ nạn nhân', '', 'NN', null, null, null, 'Trưởng A') \gset
update public.groups set household_notice_at = now() where id = :'vgid';
insert into public.households (group_id, house_no, phone) values (:'vgid', '1', '0912340001') returning id as vh1 \gset
insert into public.households (group_id, house_no, phone) values (:'vgid', '2', '0912340002') returning id as vh2 \gset
insert into public.invitations (group_id, kind, created_by) values (:'vgid', 'helper', auth.uid()) returning token as vinv \gset
insert into public.collections (group_id, name, kind, fixed_amount, created_by)
values (:'vgid', 'Quỹ an toàn', 'fixed', 50000, auth.uid()) returning id as vcid \gset
insert into public.notices (group_id, title, needs_ack, posted_by)
values (:'vgid', 'Thông báo mẫu', true, auth.uid()) returning id as vnid \gset
insert into public.polls (group_id, question, options, created_by)
values (:'vgid', 'Đồng ý không?', array['Có', 'Không'], auth.uid()) returning id as vqid \gset
insert into public.duty_rosters (group_id, name, start_on, every_weeks, houses_per_turn, created_by)
values (:'vgid', 'Quét sân', current_date, 1, 1, auth.uid()) returning id as vrid \gset

select pg_temp.act_as(:'VH');
select public.accept_invitation(:'vinv', 'Người giúp');

select pg_temp.act_as(:'AT');
select id as agid from public.create_group('Tổ kẻ xấu', '', 'KX', null, null, null, 'Kẻ xấu') \gset
update public.groups set household_notice_at = now() where id = :'agid';
insert into public.households (group_id, house_no) values (:'agid', '99') returning id as ah99 \gset

-- 1. public_group() no longer leaks the internal group id.
select pg_temp.act_as(null);
select pg_temp.check(not (public.public_group(:'vslug') ? 'id'), 'public_group omits internal id');

-- 2. Attacker cannot reassign their group_members row to join victim's group or promote role.
select pg_temp.act_as(:'AT');
select pg_temp.expect_error(format($q$update public.group_members set group_id = %L, role = 'helper' where group_id = %L$q$, :'vgid', :'agid'), 'leader_only');
select pg_temp.expect_error(format($q$update public.households set group_id = %L where id = %L$q$, :'vgid', :'ah99'), 'wrong_group');

-- 3. Helper cannot promote themselves, rewrite collection rules, alter slug/deleted_at, or delete receipt objects.
select pg_temp.act_as(:'VH');
select pg_temp.expect_error(format($q$update public.group_members set role = 'leader' where group_id = %L and user_id = auth.uid()$q$, :'vgid'), 'leader_only');
select pg_temp.expect_error(format($q$update public.collections set fixed_amount = 999999 where id = %L$q$, :'vcid'), 'leader_only');
select pg_temp.expect_error(format($q$update public.collections set show_amounts = true where id = %L$q$, :'vcid'), 'leader_only');
update public.group_members set display_name = 'Người giúp mới' where group_id = :'vgid' and user_id = auth.uid();
select pg_temp.check((select display_name = 'Người giúp mới' from public.group_members where group_id = :'vgid' and user_id = auth.uid()),
  'helper can still update own display_name');

-- Leader also cannot rewrite slug or deleted_at directly.
select pg_temp.act_as(:'VL');
select pg_temp.expect_error(format($q$update public.groups set deleted_at = now() where id = %L$q$, :'vgid'), 'leader_only');
select pg_temp.expect_error(format($q$update public.groups set slug = 'hackedslug' where id = %L$q$, :'vgid'), 'invalid_input');

-- 4. Poll votes submitted by residents (method='self') cannot be overwritten or deleted by members.
select pg_temp.act_as(null);
select pg_temp.check(public.public_vote(:'vslug', :'vqid', :'vh1', 0, '0001', true, 'v1') ->> 'status' = 'ok', 'resident votes self');
select pg_temp.act_as(:'VH');
delete from public.poll_votes where poll_id = :'vqid' and household_id = :'vh1';
select pg_temp.check((select count(*) = 1 from public.poll_votes where poll_id = :'vqid' and household_id = :'vh1'),
  'member cannot delete self poll vote');
select pg_temp.expect_error(format(
  $q$update public.poll_votes set option = 1, method = 'in_person', recorded_by = auth.uid() where poll_id = %L and household_id = %L$q$,
  :'vqid', :'vh1'
), 'row-level security');

-- 5. Receipt deletions require leader role.
insert into public.expenses (group_id, amount, note, recorded_by) values (:'vgid', 25000, 'Chổi', auth.uid()) returning id as veid \gset
insert into storage.objects (bucket_id, name) values ('receipts', :'vgid' || '/' || :'veid' || '/a.jpg');
select public.append_expense_photo(:'vgid', :'veid', :'vgid' || '/' || :'veid' || '/a.jpg');
select public.append_expense_photo(:'vgid', :'veid', :'vgid' || '/' || :'veid' || '/a.jpg');
select pg_temp.check((select array_length(photo_paths, 1) = 1 from public.expenses where id = :'veid'), 'append_expense_photo is idempotent');
delete from storage.objects where bucket_id = 'receipts' and name = :'vgid' || '/' || :'veid' || '/a.jpg';
reset role;
select pg_temp.check((select count(*) = 1 from storage.objects where bucket_id = 'receipts' and name = :'vgid' || '/' || :'veid' || '/a.jpg'),
  'helper cannot delete receipt storage object');
select pg_temp.act_as(:'VH');

-- 6. Atomic payment + exemption removal + idempotency.
insert into public.exemptions (group_id, collection_id, household_id, marked_by) values (:'vgid', :'vcid', :'vh1', auth.uid());
\set CID1 '11111111-1111-4111-8111-111111111111'
select public.record_payment_atomic(:'vgid', :'vcid', :'vh1', 50000, 'cash', current_date, :'CID1') as pid1 \gset
select public.record_payment_atomic(:'vgid', :'vcid', :'vh1', 50000, 'cash', current_date, :'CID1') as pid2 \gset
select pg_temp.check(:'pid1' = :'pid2', 'record_payment_atomic is idempotent by client_id');
select pg_temp.check((select count(*) = 0 from public.exemptions where collection_id = :'vcid' and household_id = :'vh1'),
  'record_payment_atomic clears prior exemption');

-- 7. Atomic duty record RPC.
select public.set_duty_record(:'vgid', :'vrid', 'changes', to_char(current_date, 'YYYY-MM-DD'), array[:'vh1', :'vh2']::uuid[]);
select pg_temp.check((select jsonb_array_length(changes) = 1 from public.duty_rosters where id = :'vrid'), 'set_duty_record writes turn');

-- 8. Atomic family event create + leader-only delete.
select public.create_family_event_atomic(:'vgid', 'mourning', :'vh2', current_date, 'Viếng cụ', 200000, true, 'Viếng nhà số 2') as vfid \gset
select pg_temp.check((select expense_id is not null from public.family_events where id = :'vfid'), 'create_family_event_atomic links expense');
select pg_temp.expect_error(format($q$select public.delete_family_event_atomic(%L, %L)$q$, :'vgid', :'vfid'), 'leader_only');
select pg_temp.act_as(:'VL');
select public.delete_family_event_atomic(:'vgid', :'vfid') as deleted_bundle \gset
select pg_temp.check((select count(*) = 0 from public.family_events where id = :'vfid'), 'delete_family_event_atomic deletes event');
select pg_temp.check((:'deleted_bundle'::jsonb -> 'expense') is not null, 'delete_family_event_atomic returns and removes linked expense');

-- 9. Leader can delete standalone expense, and locked collection cannot be deleted directly.
delete from public.expenses where id = :'veid' and group_id = :'vgid';
select pg_temp.check((select count(*) = 0 from public.expenses where id = :'veid'), 'leader can delete standalone expense');
update public.collections set locked_at = now() where id = :'vcid';
select pg_temp.expect_error(format($q$delete from public.collections where id = %L$q$, :'vcid'), 'collection_locked');

-- 10. purge_deleted_groups cleans up Storage receipt objects too (even with a locked collection).
reset role;
update public.groups set deleted_at = now() - interval '31 days' where id = :'vgid';
select public.purge_deleted_groups();
select pg_temp.check((select count(*) = 0 from storage.objects where bucket_id = 'receipts' and name like :'vgid' || '/%'),
  'purge_deleted_groups cleans up orphaned receipt objects');

\echo HARDENING CHECKS PASSED
