-- Brings the database in line with what the app does (src/data/source.ts), found while connecting it.
--
-- 1. Spending belongs to the group's fund, not to one collection.
-- 2. Taking a house away, or bringing it back, may relink rows in a locked collection: only the house link
--    changes, so the lock and the money trail let it through.
-- 3. Adding a receipt photo is not an edit of the amount or note.
-- 4. Helpers can take back a payment they marked by mistake, and a "told in person" mark.
-- 5. Functions for what the policies cannot do: the leader's deleted groups, putting a removed helper back,
--    and bringing back a deleted house with its old payments and answers.
-- 6. The public page lists spending once for the whole fund.

-- 1. Spending: the collection is optional.
alter table public.expenses alter column collection_id drop not null;
create index expenses_group on public.expenses (group_id, spent_on desc);

create or replace function public.check_same_group() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_group uuid;
begin
  -- Nested ifs: plpgsql cannot read a field the row does not have, even behind an "and".
  if tg_table_name = 'collections' then
    if new.template_id is not null then
      select group_id into v_group from public.meter_templates where id = new.template_id;
      if v_group is distinct from new.group_id then raise exception 'wrong_group' using errcode = 'P0001'; end if;
    end if;
    return new;
  end if;
  if tg_table_name = 'expenses' then
    if new.collection_id is not null then
      select group_id into v_group from public.collections where id = new.collection_id;
      if v_group is distinct from new.group_id then raise exception 'wrong_group' using errcode = 'P0001'; end if;
    end if;
    return new;
  end if;
  if tg_table_name = 'acknowledgements' then
    select group_id into v_group from public.notices where id = new.notice_id;
  else
    select group_id into v_group from public.collections where id = new.collection_id;
  end if;
  if v_group is distinct from new.group_id then raise exception 'wrong_group' using errcode = 'P0001'; end if;
  if new.household_id is not null then
    select group_id into v_group from public.households where id = new.household_id;
    if v_group is distinct from new.group_id then raise exception 'wrong_group' using errcode = 'P0001'; end if;
  end if;
  return new;
end;
$$;

-- True when an update only links a row to its house or unlinks it.
create or replace function public.only_house_link_changed(p_old jsonb, p_new jsonb) returns boolean
language sql immutable as $$
  select (p_old - 'household_id' - 'updated_at' - 'edit_count') = (p_new - 'household_id' - 'updated_at' - 'edit_count');
$$;

-- 2. The lock: house links may change, and rows go when their house or their whole group goes.
create or replace function public.guard_locked_collection() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_locked timestamptz;
begin
  if tg_table_name = 'collections' then
    if old.locked_at is not null and new.locked_at is null and not public.is_leader(new.group_id) then
      raise exception 'leader_only' using errcode = 'P0001';
    end if;
    -- A locked month's bills stay as they were.
    if old.locked_at is not null and new.locked_at is not null
       and (new.bill_amount, new.other_bills, new.unit, new.charges)
           is distinct from (old.bill_amount, old.other_bills, old.unit, old.charges) then
      raise exception 'collection_locked' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if tg_op = 'UPDATE' and public.only_house_link_changed(to_jsonb(old), to_jsonb(new)) then return new; end if;
  if tg_op = 'DELETE' then
    if not exists (select 1 from public.groups where id = old.group_id) then return old; end if;
    if tg_table_name = 'exemptions' and not exists (select 1 from public.households where id = old.household_id) then
      return old;
    end if;
  end if;
  select locked_at into v_locked from public.collections
  where id = coalesce(new.collection_id, old.collection_id);
  if v_locked is not null then raise exception 'collection_locked' using errcode = 'P0001'; end if;
  return coalesce(new, old);
end;
$$;

-- 2 and 3. The money trail: house links and receipt photos are not edits.
create or replace function public.audit_money() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if (to_jsonb(new) - 'updated_at' - 'edit_count' - 'household_id' - 'photo_paths')
       is distinct from (to_jsonb(old) - 'updated_at' - 'edit_count' - 'household_id' - 'photo_paths') then
      new.edit_count := old.edit_count + 1;
      insert into public.audit_log (group_id, actor, entity, entity_id, action, old_value, new_value)
      values (new.group_id, auth.uid(), tg_table_name, new.id, 'update', to_jsonb(old), to_jsonb(new));
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    insert into public.audit_log (group_id, actor, entity, entity_id, action, new_value)
    values (new.group_id, auth.uid(), tg_table_name, new.id, 'insert', to_jsonb(new));
    return new;
  end if;
  -- Deleting a whole group cascades here; the log goes with it.
  if exists (select 1 from public.groups where id = old.group_id) then
    insert into public.audit_log (group_id, actor, entity, entity_id, action, old_value)
    values (old.group_id, auth.uid(), tg_table_name, old.id, 'delete', to_jsonb(old));
  end if;
  return old;
end;
$$;

-- 4. Same rules as can() in src/core/roles.ts: payment.record covers taking a payment back.
drop policy payments_delete on public.payments;
create policy payments_delete on public.payments for delete to authenticated using (public.is_member(group_id));
create policy acks_take_back on public.acknowledgements for delete to authenticated
  using (public.is_member(group_id) and method = 'in_person');

-- 5. Groups this leader deleted in the last 30 days, newest first. The policies hide deleted groups.
create or replace function public.my_deleted_groups() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id, 'name', g.name, 'deletedAt', g.deleted_at, 'purgeOn', g.deleted_at + interval '30 days')
    order by g.deleted_at desc), '[]'::jsonb)
  from public.groups g
  join public.group_members m on m.group_id = g.id and m.user_id = auth.uid() and m.role = 'leader'
  where g.deleted_at > now() - interval '30 days';
$$;

-- Undo after taking a helper off: only someone who was a helper here can be put back.
create or replace function public.restore_helper(p_group_id uuid, p_user_id uuid, p_display_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_leader(p_group_id) then raise exception 'leader_only' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.former_members where group_id = p_group_id and user_id = p_user_id) then
    raise exception 'not_a_helper' using errcode = 'P0001';
  end if;
  insert into public.group_members (group_id, user_id, role, display_name)
  values (p_group_id, p_user_id, 'helper', left(coalesce(p_display_name, ''), 80))
  on conflict (group_id, user_id) do nothing;
end;
$$;

-- Undo after deleting a house: the house comes back with its id, and the payments, readings, answers and
-- book entries kept under its house number find it again.
create or replace function public.restore_household(
  p_group_id uuid, p_id uuid, p_house_no text, p_name text, p_phone text, p_proxy_phone text, p_note text
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_leader(p_group_id) then raise exception 'leader_only' using errcode = 'P0001'; end if;
  insert into public.households (id, group_id, house_no, name, phone, proxy_phone, note)
  values (p_id, p_group_id, p_house_no, coalesce(p_name, ''), p_phone, p_proxy_phone, coalesce(p_note, ''))
  on conflict (id) do nothing;
  update public.payments p set household_id = p_id
  where p.group_id = p_group_id and p.household_id is null and p.house_no = p_house_no
    and not exists (select 1 from public.payments x where x.collection_id = p.collection_id and x.household_id = p_id);
  update public.meter_readings r set household_id = p_id
  where r.group_id = p_group_id and r.household_id is null and r.house_no = p_house_no
    and not exists (select 1 from public.meter_readings x where x.collection_id = r.collection_id and x.household_id = p_id);
  update public.poll_votes v set household_id = p_id
  where v.group_id = p_group_id and v.household_id is null and v.house_no = p_house_no
    and not exists (select 1 from public.poll_votes x where x.poll_id = v.poll_id and x.household_id = p_id);
  update public.family_events set household_id = p_id
  where group_id = p_group_id and household_id is null and house_no = p_house_no;
end;
$$;

-- 6. The public page: spending listed once for the fund.
create or replace function public.public_group(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', g.id,
    'name', g.name,
    'area', g.area,
    'code', g.code,
    'bankBin', g.bank_bin,
    'accountNo', g.account_no,
    'accountName', g.account_name,
    'households', coalesce((
      select jsonb_agg(jsonb_build_object('id', h.id, 'houseNo', h.house_no,
                                          'canAck', (h.phone is not null or h.proxy_phone is not null)))
      from public.households h where h.group_id = g.id), '[]'::jsonb),
    'notices', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', n.id, 'title', n.title, 'body', n.body, 'meetingAt', n.meeting_at, 'needsAck', n.needs_ack,
        'createdAt', n.created_at, 'editedAt', n.edited_at,
        'ackCount', (select count(*) from public.acknowledgements a where a.notice_id = n.id),
        'householdCount', (select count(*) from public.households h where h.group_id = g.id)
      ) order by n.created_at desc)
      from public.notices n where n.group_id = g.id), '[]'::jsonb),
    'collections', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'name', c.name, 'kind', c.kind, 'fixedAmount', c.fixed_amount, 'dueOn', c.due_on,
        'lockedAt', c.locked_at, 'createdAt', c.created_at,
        'showAmounts', c.show_amounts,
        -- Meter months: the readings are shown like the sheet put up by the stairs (house numbers only).
        'meter', case when c.kind = 'meter' then jsonb_build_object(
          'templateId', c.template_id, 'unit', c.unit, 'charges', c.charges,
          'billAmount', c.bill_amount, 'otherBills', c.other_bills,
          'readings', coalesce((
            select jsonb_agg(jsonb_build_object('householdId', r.household_id, 'houseNo', r.house_no,
                                                'prev', r.prev, 'curr', r.curr))
            from public.meter_readings r where r.collection_id = c.id), '[]'::jsonb)) end,
        'collected', coalesce((select sum(p.amount) from public.payments p where p.collection_id = c.id), 0),
        -- Exempt households are left out entirely: who is exempt stays with the leader and helpers.
        'contributions', coalesce((
          select jsonb_agg(jsonb_build_object(
            'householdId', p.household_id,
            'houseNo', p.house_no,
            'amount', case when c.show_amounts and c.kind in ('fixed', 'meter') then p.amount end,
            'editCount', p.edit_count))
          from public.payments p where p.collection_id = c.id), '[]'::jsonb)
      ) order by c.created_at desc)
      from public.collections c where c.group_id = g.id), '[]'::jsonb),
    'expenses', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'amount', e.amount, 'note', e.note, 'spentOn', e.spent_on,
        'photoPaths', e.photo_paths, 'editCount', e.edit_count)
        order by e.spent_on desc, e.created_at desc)
      from public.expenses e where e.group_id = g.id), '[]'::jsonb),
    -- Polls: totals only, never which house chose what; totals hidden until shown or closed.
    'polls', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'question', q.question, 'note', q.note, 'options', to_jsonb(q.options),
        'closesOn', q.closes_on, 'closedAt', q.closed_at, 'showResults', q.show_results, 'createdAt', q.created_at,
        'open', public.poll_is_open(q.closes_on, q.closed_at),
        'counts', case when q.show_results or not public.poll_is_open(q.closes_on, q.closed_at) then (
          select jsonb_agg((select count(*) from public.poll_votes v where v.poll_id = q.id and v.option = i - 1) order by i)
          from generate_subscripts(q.options, 1) i) end,
        'voteCount', (select count(*) from public.poll_votes v where v.poll_id = q.id),
        'householdCount', (select count(*) from public.households h where h.group_id = g.id)
      ) order by q.created_at desc)
      from public.polls q where q.group_id = g.id), '[]'::jsonb),
    -- Rotas: house numbers only. The phone puts them in house-number order and works out the turns.
    'rosters', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'name', r.name, 'startOn', r.start_on, 'everyWeeks', r.every_weeks,
        'housesPerTurn', r.houses_per_turn, 'changes', r.changes, 'done', r.done,
        'order', coalesce((
          select jsonb_agg(jsonb_build_object('id', h.id, 'houseNo', h.house_no))
          from public.households h where h.group_id = g.id and not (h.id = any (r.skip_ids))), '[]'::jsonb)
      ) order by r.created_at)
      from public.duty_rosters r where r.group_id = g.id), '[]'::jsonb)
  )
  from public.groups g
  where g.slug = p_slug and g.deleted_at is null;
$$;

-- New functions: Supabase grants every new function to signed-in users, so take that back first.
revoke execute on function public.only_house_link_changed(jsonb, jsonb) from public, anon, authenticated;
revoke execute on function public.my_deleted_groups() from public, anon, authenticated;
revoke execute on function public.restore_helper(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.restore_household(uuid, uuid, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.check_same_group() from public, anon, authenticated;
revoke execute on function public.guard_locked_collection() from public, anon, authenticated;
revoke execute on function public.audit_money() from public, anon, authenticated;
revoke execute on function public.public_group(text) from public, anon, authenticated;
grant execute on function public.my_deleted_groups() to authenticated;
grant execute on function public.restore_helper(uuid, uuid, text) to authenticated;
grant execute on function public.restore_household(uuid, uuid, text, text, text, text, text) to authenticated;
grant execute on function public.public_group(text) to anon, authenticated;
