-- Run: tools/test-db.sh. Each check raises an exception when it fails.
\set ON_ERROR_STOP 1
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;
grant select, insert, delete on storage.objects to authenticated;

insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a', 'leader@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'helper@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'stranger@example.com');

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

-- Leader creates the group.
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select id as gid, slug from public.create_group('Tập thể Thanh Niên Xung Kích', 'Hà Nội', 'tnxk', '970436', '0011001234567', 'QUY TNXK', 'Tổ trưởng') \gset
select pg_temp.check((select code from public.groups where id = :'gid') = 'TNXK', 'leader sees own group, code upper-cased');

-- Households go in only after the leader confirms the households were told.
select pg_temp.expect_error(format($q$insert into public.households (group_id, house_no) values (%L, '1')$q$, :'gid'), 'household_notice_needed');
update public.groups set household_notice_at = '2000-01-01', household_notice_by = null where id = :'gid';
select pg_temp.check((select household_notice_by = auth.uid() and household_notice_at > '2026-01-01' from public.groups where id = :'gid'),
  'confirming keeps who and the real time');
select household_notice_at as notice_at from public.groups where id = :'gid' \gset
update public.groups set household_notice_at = null where id = :'gid';
select pg_temp.check((select household_notice_at = :'notice_at' from public.groups where id = :'gid'), 'the confirmation cannot be taken back or rewritten');

insert into public.households (group_id, house_no, name, phone, proxy_phone) values
  (:'gid', '15', 'Nguyễn Văn A', '0912345678', null),
  (:'gid', '16', 'Trần B', null, '0987650001'),
  (:'gid', '17', 'Lê C', null, null);
select id as h15 from public.households where house_no = '15' \gset
select id as h16 from public.households where house_no = '16' \gset
select id as h17 from public.households where house_no = '17' \gset
select pg_temp.expect_error(format($q$insert into public.households (group_id, house_no) values (%L, ' 15 ')$q$, :'gid'), 'households_house_no');

insert into public.collections (group_id, name, kind, fixed_amount, created_by)
values (:'gid', 'Quỹ khuyến học 2027', 'fixed', 100000, auth.uid()) returning id as cid \gset

-- Invite a helper.
insert into public.invitations (group_id, kind, created_by) values (:'gid', 'helper', auth.uid()) returning token as invite \gset

-- Stranger sees nothing.
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select count(*) from public.groups) = 0, 'stranger sees no group');
select pg_temp.check((select count(*) from public.households) = 0, 'stranger sees no household');
select pg_temp.expect_error(format($q$insert into public.payments (group_id, collection_id, household_id, house_no, amount, method, recorded_by) values (%L, %L, %L, '15', 100000, 'cash', auth.uid())$q$, :'gid', :'cid', :'h15'), 'row-level security');

-- The invited person sees only the group's name before joining.
select pg_temp.check((select count(*) from public.invitations) = 0, 'stranger cannot read invitations');
select pg_temp.check(public.invitation_preview(:'invite') ->> 'groupName' is not null, 'invite link shows the group name');
select pg_temp.check(public.invitation_preview('nope') is null, 'a wrong link shows nothing');

-- Helper joins and records.
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select public.accept_invitation(:'invite', 'Thủ quỹ');
select pg_temp.check(public.invitation_preview(:'invite') is null, 'a used link shows nothing');
select pg_temp.check(public.member_role(:'gid') = 'helper', 'helper joined through the invitation');
insert into public.payments (group_id, collection_id, household_id, house_no, amount, method, recorded_by)
values (:'gid', :'cid', :'h15', 'ignored', 100000, 'cash', auth.uid()) returning id as p15 \gset
select pg_temp.check((select house_no from public.payments where id = :'p15') = '15', 'payment copies the house number');
select pg_temp.expect_error(format($q$insert into public.payments (group_id, collection_id, household_id, house_no, amount, method, recorded_by) values (%L, %L, %L, '15', 100000, 'cash', auth.uid())$q$, :'gid', :'cid', :'h15'), 'payments_one_per_household');
insert into public.payments (group_id, collection_id, household_id, house_no, amount, method, recorded_by)
values (:'gid', :'cid', :'h16', '', 100000, 'transfer', auth.uid());
insert into public.exemptions (group_id, collection_id, household_id, marked_by) values (:'gid', :'cid', :'h17', auth.uid());
insert into public.expenses (group_id, collection_id, amount, note, recorded_by) values (:'gid', :'cid', 50000, 'Mua phần thưởng', auth.uid());
update public.payments set amount = 120000 where id = :'p15';
select pg_temp.check((select edit_count from public.payments where id = :'p15') = 1, 'editing a payment counts the edit');
select pg_temp.check((select count(*) from public.audit_log where entity_id = :'p15' and action = 'update'
  and old_value->>'amount' = '100000' and new_value->>'amount' = '120000') = 1, 'audit log keeps old and new amount');
select pg_temp.check((select count(*) from public.payments where id = :'p15') = 1, 'helper reads payments');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
delete from public.payments where id = :'p15';
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) from public.payments where id = :'p15') = 1, 'someone outside the group cannot delete a payment');
delete from public.collections where id = :'cid';
select pg_temp.check((select count(*) from public.collections where id = :'cid') = 1, 'helper cannot delete a collection');
update public.collections set locked_at = now() where id = :'cid';
select pg_temp.expect_error(format($q$insert into public.expenses (group_id, collection_id, amount, note, recorded_by) values (%L, %L, 1000, 'x', auth.uid())$q$, :'gid', :'cid'), 'collection_locked');
select pg_temp.expect_error(format($q$update public.collections set locked_at = null where id = %L$q$, :'cid'), 'leader_only');
select pg_temp.expect_error(format($q$select public.delete_group(%L, 'x')$q$, :'gid'), 'leader_only');

-- Leader unlocks and removes a household that paid; the total stays.
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
update public.collections set locked_at = null where id = :'cid';
delete from public.households where id = :'h16';
select pg_temp.check((select household_id is null and house_no = '16' from public.payments where house_no = '16'), 'payment stays as "Hộ đã rời"');

-- Notice + public page.
insert into public.notices (group_id, title, needs_ack, posted_by) values (:'gid', 'Họp tổ tối thứ 6', true, auth.uid()) returning id as nid \gset
select pg_temp.act_as(null);
select public.public_group(:'slug') as page \gset
select pg_temp.check((:'page'::jsonb -> 'collections' -> 0 ->> 'collected')::bigint = 220000, 'public page: total collected');
select pg_temp.check((:'page'::jsonb -> 'expenses' -> 0 ->> 'amount')::bigint = 50000, 'public page: spending listed');
select pg_temp.check(:'page' not like '%Nguyễn%' and :'page' not like '%0912345678%' and :'page' not like '%Trần%', 'public page has no names or phones');
select pg_temp.check(jsonb_array_length(:'page'::jsonb -> 'collections' -> 0 -> 'contributions') = 2, 'public page lists 2 contributions');
select pg_temp.check((:'page'::jsonb -> 'collections' -> 0 -> 'contributions' -> 0 ->> 'amount') is null, 'amounts hidden by default');
select pg_temp.check(position('exempt' in :'page') = 0, 'public page does not say who is exempt');
select pg_temp.expect_error('select count(*) from public.households', 'permission denied');

-- Anonymous "đã biết".
select pg_temp.check(public.public_acknowledge(:'slug', :'nid', :'h15', '1111', true, 'v1') ->> 'status' = 'wrong', 'wrong last four');
select pg_temp.check(public.public_acknowledge(:'slug', :'nid', :'h15', '5678', false, 'v1') ->> 'status' = 'needsConsent', 'first time needs consent');
select pg_temp.check(public.public_acknowledge(:'slug', :'nid', :'h15', '5678', true, 'v1') ->> 'status' = 'ok', 'right last four with consent');
select pg_temp.check(public.public_acknowledge(:'slug', :'nid', :'h17', '0000', true, 'v1') ->> 'status' = 'noPhone', 'household without phone');
select pg_temp.check((public.public_group(:'slug') -> 'notices' -> 0 ->> 'ackCount')::int = 1, 'ack count goes up');
select public.public_acknowledge(:'slug', :'nid', :'h15', '0000', true, 'v1') from generate_series(1, 5);
select pg_temp.check(public.public_acknowledge(:'slug', :'nid', :'h15', '5678', true, 'v1') ->> 'status' = 'locked', '5 wrong tries lock the household');
select pg_temp.expect_error(format($q$select public.create_group('x','','AB',null,null,null,'')$q$), 'permission denied');

-- Leadership hand-over needs the helper to accept.
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select public.offer_leadership(:'gid', '00000000-0000-0000-0000-00000000000b') as lead_token \gset
select pg_temp.check(public.member_role(:'gid') = 'leader', 'still leader before the helper accepts');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select public.accept_invitation(:'lead_token', 'Thủ quỹ');
select pg_temp.check(public.member_role(:'gid') = 'leader', 'helper is leader after accepting');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select pg_temp.check(public.member_role(:'gid') = 'helper', 'old leader is now a helper');

-- Collections by meter reading. b is now the leader, a a helper.
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect_error(format($q$insert into public.meter_templates (group_id, name, unit, created_by) values (%L, 'Tiền nước', 'khối', auth.uid())$q$, :'gid'), 'row-level security');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
insert into public.meter_templates (group_id, name, unit, charges, created_by)
values (:'gid', 'Tiền nước', 'khối', '[{"name": "Điện bơm", "amount": 1000, "basis": "perUnit", "fee": false}]', auth.uid())
returning id as tid \gset
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select public.create_meter_month(:'tid', 'Tiền nước tháng 11/2026') as m1 \gset
select pg_temp.check((select count(*) from public.meter_readings where collection_id = :'m1' and prev is null) = 2, 'helper makes a month with a row per house');
update public.meter_readings set prev = 100, curr = 110 where collection_id = :'m1' and household_id = :'h15';
select pg_temp.expect_error(format($q$update public.meter_readings set curr = 90 where collection_id = %L and household_id = %L$q$, :'m1', :'h15'), 'meter_readings_check');
update public.collections set bill_amount = 50000 where id = :'m1';
select public.create_meter_month(:'tid', 'Tiền nước tháng 12/2026') as m2 \gset
select pg_temp.check((select prev from public.meter_readings where collection_id = :'m2' and household_id = :'h15') = 110, 'next month starts from last month''s reading');
select pg_temp.check((select unit = 'khối' and jsonb_array_length(charges) = 1 from public.collections where id = :'m2'), 'month copies the unit and charges');
select pg_temp.expect_error(format($q$insert into public.collections (group_id, name, kind, created_by) values (%L, 'x', 'meter', auth.uid())$q$, :'gid'), 'collections_check');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
update public.collections set locked_at = now() where id = :'m1';
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect_error(format($q$update public.meter_readings set curr = 120 where collection_id = %L and household_id = %L$q$, :'m1', :'h15'), 'collection_locked');
select pg_temp.expect_error(format($q$update public.collections set bill_amount = 1000 where id = %L$q$, :'m1'), 'collection_locked');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect_error(format($q$select public.create_meter_month(%L, 'x')$q$, :'tid'), 'not_found');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
insert into public.meter_templates (group_id, name, unit, created_by) select :'gid', 'Mẫu ' || i, 'khối', auth.uid() from generate_series(1, 19) i;
select pg_temp.expect_error(format($q$insert into public.meter_templates (group_id, name, unit, created_by) values (%L, 'Mẫu 21', 'khối', auth.uid())$q$, :'gid'), 'limit_meter_templates');
select pg_temp.act_as(null);
select public.public_group(:'slug') as page \gset
select pg_temp.check((:'page'::jsonb -> 'collections' -> 0 -> 'meter' ->> 'unit') = 'khối', 'public page has the month''s unit');
select pg_temp.check(jsonb_array_length(:'page'::jsonb -> 'collections' -> 1 -> 'meter' -> 'readings') = 2, 'public page has the readings');
select pg_temp.check(:'page' not like '%Nguyễn%', 'meter readings carry no names');

-- Việc chung. b is the leader, a a helper.
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
insert into public.households (group_id, house_no, name, phone) values (:'gid', '18', 'Phạm D', '0900001234') returning id as h18 \gset
insert into public.polls (group_id, question, options, created_by)
values (:'gid', 'Lắp camera đầu ngõ?', array['Đồng ý', 'Không đồng ý'], auth.uid()) returning id as qid \gset
select pg_temp.expect_error(format($q$insert into public.polls (group_id, question, options, created_by) values (%L, 'x', array['Một'], auth.uid())$q$, :'gid'), 'polls_options_check');
select pg_temp.expect_error(format($q$insert into public.poll_votes (group_id, poll_id, household_id, option, method, recorded_by) values (%L, %L, %L, 0, 'self', auth.uid())$q$, :'gid', :'qid', :'h18'), 'row-level security');
insert into public.poll_votes (group_id, poll_id, household_id, option, method, recorded_by)
values (:'gid', :'qid', :'h17', 0, 'in_person', auth.uid());
select pg_temp.check((select house_no from public.poll_votes where poll_id = :'qid' and household_id = :'h17') = '17', 'answer in person keeps the house number');
select pg_temp.expect_error(format($q$insert into public.poll_votes (group_id, poll_id, household_id, option, method, recorded_by) values (%L, %L, %L, 4, 'in_person', auth.uid())$q$, :'gid', :'qid', :'h18'), 'invalid_input');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select count(*) from public.polls) = 0, 'stranger sees no polls');
select pg_temp.act_as(null);
select pg_temp.check(public.public_vote(:'slug', :'qid', :'h18', 1, '0000', true, 'v1') ->> 'status' = 'wrong', 'vote: wrong last four');
select pg_temp.check(public.public_vote(:'slug', :'qid', :'h18', 1, '1234', false, 'v1') ->> 'status' = 'needsConsent', 'vote: first time needs consent');
select pg_temp.check(public.public_vote(:'slug', :'qid', :'h18', 1, '1234', true, 'v1') ->> 'status' = 'ok', 'vote: right last four');
select pg_temp.check(public.public_vote(:'slug', :'qid', :'h18', 0, '1234', true, 'v1') ->> 'status' = 'ok', 'vote: house changes its answer');
select pg_temp.expect_error(format($q$select public.public_vote(%L, %L, %L, 7, '1234', true, 'v1')$q$, :'slug', :'qid', :'h18'), 'invalid_input');
select public.public_group(:'slug') as page \gset
select pg_temp.check((:'page'::jsonb -> 'polls' -> 0 ->> 'voteCount')::int = 2, 'one answer per house');
select pg_temp.check((:'page'::jsonb -> 'polls' -> 0 -> 'counts') = 'null'::jsonb, 'totals hidden while open');
select pg_temp.check((:'page'::jsonb -> 'polls')::text not like '%' || :'h18' || '%', 'public page does not say which house chose what');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
delete from public.polls where id = :'qid';
select pg_temp.check((select count(*) from public.polls where id = :'qid') = 1, 'helper cannot delete a poll');
update public.polls set closed_at = now() where id = :'qid';
select pg_temp.act_as(null);
select pg_temp.check(public.public_vote(:'slug', :'qid', :'h18', 1, '1234', true, 'v1') ->> 'status' = 'closed', 'closed poll takes no answers');
select pg_temp.check((public.public_group(:'slug') -> 'polls' -> 0 -> 'counts') = '[2, 0]'::jsonb, 'totals shown once closed');

select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
insert into public.duty_rosters (group_id, name, start_on, every_weeks, houses_per_turn, skip_ids, created_by)
values (:'gid', 'Quét ngõ', current_date, 1, 1, array[:'h17']::uuid[], auth.uid()) returning id as rid \gset
select pg_temp.expect_error(format($q$insert into public.duty_rosters (group_id, name, start_on, every_weeks, houses_per_turn, created_by) values (%L, 'x', current_date, 3, 1, auth.uid())$q$, :'gid'), 'duty_rosters_every_weeks_check');
update public.duty_rosters set done = jsonb_build_array(jsonb_build_object('on', current_date, 'householdIds', jsonb_build_array(:'h15'))) where id = :'rid';
insert into public.duty_rosters (group_id, name, start_on, every_weeks, houses_per_turn, created_by)
select :'gid', 'Lịch ' || i, current_date, 1, 1, auth.uid() from generate_series(1, 9) i;
select pg_temp.expect_error(format($q$insert into public.duty_rosters (group_id, name, start_on, every_weeks, houses_per_turn, created_by) values (%L, 'Lịch 11', current_date, 1, 1, auth.uid())$q$, :'gid'), 'limit_rosters');
select pg_temp.act_as(null);
select public.public_group(:'slug') as page \gset
select pg_temp.check((select jsonb_array_length(r -> 'order') from jsonb_array_elements(:'page'::jsonb -> 'rosters') r where r ->> 'id' = :'rid') = 2, 'rota leaves out the skipped house');
select pg_temp.check(:'page' not like '%Lê C%', 'rota carries no names');

select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
insert into public.family_events (group_id, kind, household_id, happened_on, amount, recorded_by)
values (:'gid', 'mourning', :'h18', current_date, 500000, auth.uid()) returning id as fid \gset
select pg_temp.check((select house_no from public.family_events where id = :'fid') = '18', 'entry keeps the house number');
delete from public.family_events where id = :'fid';
select pg_temp.check((select count(*) from public.family_events) = 1, 'helper cannot delete an entry');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select count(*) from public.family_events) = 0, 'stranger cannot read the book');
select pg_temp.act_as(null);
select pg_temp.check(public.public_group(:'slug')::text not like '%mourning%', 'the book is not on the public page');
select pg_temp.expect_error('select count(*) from public.family_events', 'permission denied');

-- A helper taken off the group is told so, and joining again lets them back in. b is the leader.
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
select pg_temp.check(public.group_status(:'gid') = 'not_found', 'a stranger only learns the group is not there');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
insert into public.invitations (group_id, kind, created_by) values (:'gid', 'helper', auth.uid()) returning token as invite2 \gset
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
select public.accept_invitation(:'invite2', 'Người giúp mới');
select pg_temp.check(public.group_status(:'gid') = 'member', 'a helper is a member');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
delete from public.group_members where group_id = :'gid' and user_id = '00000000-0000-0000-0000-00000000000c';
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
select pg_temp.check(public.group_status(:'gid') = 'removed', 'a removed helper is told they are no longer in the group');
select pg_temp.check((select count(*) from public.groups where id = :'gid') = 0, 'a removed helper no longer sees the group');
select pg_temp.check((select count(*) from public.former_members) = 0, 'nobody reads the list of removed helpers directly');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
insert into public.invitations (group_id, kind, created_by) values (:'gid', 'helper', auth.uid()) returning token as invite3 \gset
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
select public.accept_invitation(:'invite3', 'Người giúp mới');
select pg_temp.check(public.group_status(:'gid') = 'member', 'joining again lets a removed helper back in');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
delete from public.group_members where group_id = :'gid' and user_id = '00000000-0000-0000-0000-00000000000c';

-- Delete and restore.
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error(format($q$select public.delete_group(%L, 'Sai tên')$q$, :'gid'), 'confirm_name_mismatch');
select public.delete_group(:'gid', 'Tập thể Thanh Niên Xung Kích');
select pg_temp.act_as(null);
select pg_temp.check(public.public_group(:'slug') is null, 'deleted group page is off');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select public.restore_group(:'gid');
select pg_temp.check(public.public_group(:'slug') is not null, 'restored group page is back');

-- Storage: only members upload into their group's folder.
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('receipts', %L)$q$, :'gid' || '/x/1.jpg'), 'row-level security');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
insert into storage.objects (bucket_id, name) values ('receipts', :'gid' || '/x/1.jpg');

-- Group limit: 3 per account.
select public.create_group('Tổ 2', '', 'T2', null, null, null, '');
select public.create_group('Tổ 3', '', 'T3', null, null, null, '');
select pg_temp.expect_error($q$select public.create_group('Tổ 4', '', 'T4', null, null, null, '')$q$, 'limit_groups');

reset role;
\echo ALL DATABASE CHECKS PASSED
