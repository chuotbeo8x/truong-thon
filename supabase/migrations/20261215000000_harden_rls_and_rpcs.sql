-- Hardens RLS policies and adds atomic RPCs for multi-step/concurrent app mutations.
--
-- 1. Lock group_members(group_id, user_id, role) on direct updates so authenticated users cannot
--    move their membership row into another group or promote themselves to leader.
-- 2. Lock group_id across all tenant tables on update.
-- 3. Protect groups(deleted_at, slug) from direct updates (must go through delete_group/restore_group).
-- 4. Restrict helper updates on collections to locking and entering meter bills.
-- 5. Restrict poll_votes update/delete to method = 'in_person' and storage receipt deletes to leaders.
-- 6. Remove unused internal group id from public_group().
-- 7. Provide atomic RPCs for payment+unexempt, expense photo append, duty updates, and family events.
-- 8. Clean up Storage receipt objects when purging expired deleted groups.

-- 1. group_members: authenticated users may only update their own display_name.
create or replace function public.guard_group_members_update() returns trigger
language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon')
     and (new.group_id, new.user_id, new.role) is distinct from (old.group_id, old.user_id, old.role) then
    raise exception 'leader_only' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger group_members_immutable before update on public.group_members
  for each row execute function public.guard_group_members_update();

-- 2. Lock group_id on update across all group-owned tables.
create or replace function public.guard_immutable_group_id() returns trigger
language plpgsql as $$
begin
  if new.group_id is distinct from old.group_id then
    raise exception 'wrong_group' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'households', 'collections', 'meter_templates', 'meter_readings',
    'payments', 'exemptions', 'expenses', 'notices', 'acknowledgements',
    'polls', 'poll_votes', 'duty_rosters', 'family_events'
  ]
  loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.guard_immutable_group_id()',
      t || '_immutable_group', t
    );
  end loop;
end;
$$;

-- 3. groups: deleted_at and slug cannot be overwritten directly by authenticated clients.
create or replace function public.guard_groups_update() returns trigger
language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.deleted_at is distinct from old.deleted_at then
      raise exception 'leader_only' using errcode = 'P0001';
    end if;
    if new.slug is distinct from old.slug then
      raise exception 'invalid_input' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger groups_guard_update before update on public.groups
  for each row execute function public.guard_groups_update();

-- 4. Collections lock + helper column guard.
create or replace function public.guard_locked_collection() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_locked timestamptz;
begin
  if tg_table_name = 'collections' then
    if tg_op = 'DELETE' then
      if old.locked_at is not null and exists (select 1 from public.groups where id = old.group_id) then
        raise exception 'collection_locked' using errcode = 'P0001';
      end if;
      return old;
    end if;
    if old.locked_at is not null and new.locked_at is null and not public.is_leader(new.group_id) then
      raise exception 'leader_only' using errcode = 'P0001';
    end if;
    -- A locked collection's bills and details stay as they were.
    if old.locked_at is not null and new.locked_at is not null
       and (new.bill_amount, new.other_bills, new.unit, new.charges)
           is distinct from (old.bill_amount, old.other_bills, old.unit, old.charges) then
      raise exception 'collection_locked' using errcode = 'P0001';
    end if;
    -- Helpers may only lock the collection or update meter bills, not rewrite core rules.
    if current_user in ('authenticated', 'anon') and not public.is_leader(new.group_id)
       and (new.name, new.kind, new.fixed_amount, new.due_on, new.show_amounts, new.template_id, new.unit, new.charges)
           is distinct from (old.name, old.kind, old.fixed_amount, old.due_on, old.show_amounts, old.template_id, old.unit, old.charges) then
      raise exception 'leader_only' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if tg_op = 'UPDATE' and public.only_house_link_changed(to_jsonb(old), to_jsonb(new)) then return new; end if;
  if tg_op = 'DELETE' then
    if not exists (select 1 from public.groups where id = old.group_id) then return old; end if;
    if tg_table_name = 'exemptions' then
      if not exists (select 1 from public.households where id = old.household_id) then
        return old;
      end if;
    end if;
  end if;
  select locked_at into v_locked from public.collections
  where id = coalesce(new.collection_id, old.collection_id);
  if v_locked is not null then raise exception 'collection_locked' using errcode = 'P0001'; end if;
  return coalesce(new, old);
end;
$$;

create trigger collections_lock_delete before delete on public.collections
  for each row execute function public.guard_locked_collection();

-- 5. Tighter RLS policies on poll_votes and receipts storage bucket.
drop policy if exists poll_votes_edit on public.poll_votes;
create policy poll_votes_edit on public.poll_votes for update to authenticated
  using (public.is_member(group_id) and method = 'in_person')
  with check (public.is_member(group_id) and method = 'in_person' and recorded_by = auth.uid());

drop policy if exists poll_votes_delete on public.poll_votes;
create policy poll_votes_delete on public.poll_votes for delete to authenticated
  using (public.is_member(group_id) and method = 'in_person');

drop policy if exists receipts_delete on storage.objects;
create policy receipts_delete on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and public.is_leader(((storage.foldername(name))[1])::uuid));

-- 6. Remove unused internal group id from public_group().
create or replace function public.public_group(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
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
        'meter', case when c.kind = 'meter' then jsonb_build_object(
          'templateId', c.template_id, 'unit', c.unit, 'charges', c.charges,
          'billAmount', c.bill_amount, 'otherBills', c.other_bills,
          'readings', coalesce((
            select jsonb_agg(jsonb_build_object('householdId', r.household_id, 'houseNo', r.house_no,
                                                'prev', r.prev, 'curr', r.curr))
            from public.meter_readings r where r.collection_id = c.id), '[]'::jsonb)) end,
        'collected', coalesce((select sum(p.amount) from public.payments p where p.collection_id = c.id), 0),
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

-- 7. Atomic RPCs (security invoker so RLS & triggers always apply).
create or replace function public.append_expense_photo(
  p_group_id uuid,
  p_expense_id uuid,
  p_path text
) returns void
language plpgsql security invoker set search_path = public as $$
declare v_paths text[];
begin
  if btrim(coalesce(p_path, '')) = '' then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  select photo_paths into v_paths
  from public.expenses
  where id = p_expense_id and group_id = p_group_id
  for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if p_path = any(v_paths) then
    return;
  end if;
  if coalesce(array_length(v_paths, 1), 0) >= 3 then
    raise exception 'limit_photos' using errcode = 'P0001';
  end if;
  update public.expenses
  set photo_paths = array_append(v_paths, p_path)
  where id = p_expense_id and group_id = p_group_id;
end;
$$;

create or replace function public.set_duty_record(
  p_group_id uuid,
  p_roster_id uuid,
  p_column text,
  p_on text,
  p_household_ids uuid[]
) returns void
language plpgsql security invoker set search_path = public as $$
declare
  v_current jsonb;
  v_next jsonb;
begin
  if p_column not in ('changes', 'done') or coalesce(p_on, '') !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if p_column = 'changes' and p_household_ids is not null
     and coalesce(array_length(p_household_ids, 1), 0) not between 1 and 5 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if p_column = 'changes' then
    select changes into v_current from public.duty_rosters where id = p_roster_id and group_id = p_group_id for update;
  else
    select done into v_current from public.duty_rosters where id = p_roster_id and group_id = p_group_id for update;
  end if;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  v_next := coalesce((
    select jsonb_agg(elem)
    from jsonb_array_elements(v_current) as elem
    where elem ->> 'on' is distinct from p_on
  ), '[]'::jsonb);
  if p_household_ids is not null then
    v_next := v_next || jsonb_build_array(jsonb_build_object('on', p_on, 'householdIds', to_jsonb(p_household_ids)));
  end if;
  if p_column = 'changes' then
    update public.duty_rosters set changes = v_next where id = p_roster_id and group_id = p_group_id;
  else
    update public.duty_rosters set done = v_next where id = p_roster_id and group_id = p_group_id;
  end if;
end;
$$;

create or replace function public.record_payment_atomic(
  p_group_id uuid,
  p_collection_id uuid,
  p_household_id uuid,
  p_amount bigint,
  p_method text,
  p_paid_on date,
  p_client_id uuid default null
) returns uuid
language plpgsql security invoker set search_path = public as $$
declare v_id uuid;
begin
  if p_client_id is not null then
    select id into v_id from public.payments where client_id = p_client_id;
    if found then
      return v_id;
    end if;
  end if;
  insert into public.payments (
    group_id, collection_id, household_id, house_no, amount, method, paid_on, recorded_by, client_id
  )
  values (
    p_group_id,
    p_collection_id,
    p_household_id,
    '',
    p_amount,
    p_method,
    coalesce(p_paid_on, current_date),
    auth.uid(),
    coalesce(p_client_id, gen_random_uuid())
  )
  returning id into v_id;
  delete from public.exemptions
  where group_id = p_group_id and collection_id = p_collection_id and household_id = p_household_id;
  return v_id;
end;
$$;

create or replace function public.create_family_event_atomic(
  p_group_id uuid,
  p_kind text,
  p_household_id uuid,
  p_happened_on date,
  p_note text,
  p_amount bigint,
  p_from_fund boolean,
  p_expense_note text
) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_expense_id uuid := null;
  v_event_id uuid;
begin
  if p_from_fund then
    if p_amount is null then
      raise exception 'invalid_input' using errcode = 'P0001';
    end if;
    insert into public.expenses (group_id, amount, note, spent_on, photo_paths, recorded_by)
    values (p_group_id, p_amount, coalesce(btrim(p_expense_note), ''), p_happened_on, '{}', auth.uid())
    returning id into v_expense_id;
  end if;
  insert into public.family_events (
    group_id, kind, household_id, house_no, happened_on, note, amount, expense_id, recorded_by
  )
  values (
    p_group_id, p_kind, p_household_id, '', p_happened_on, coalesce(btrim(p_note), ''), p_amount, v_expense_id, auth.uid()
  )
  returning id into v_event_id;
  return v_event_id;
end;
$$;

create or replace function public.delete_family_event_atomic(
  p_group_id uuid,
  p_event_id uuid
) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  v_event public.family_events;
  v_expense public.expenses;
  v_has_expense boolean := false;
begin
  if not public.is_leader(p_group_id) then
    raise exception 'leader_only' using errcode = 'P0001';
  end if;
  delete from public.family_events
  where id = p_event_id and group_id = p_group_id
  returning * into v_event;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if v_event.expense_id is not null then
    delete from public.expenses
    where id = v_event.expense_id and group_id = p_group_id
    returning * into v_expense;
    v_has_expense := found;
  end if;
  return jsonb_build_object(
    'event', to_jsonb(v_event),
    'expense', case when v_has_expense then to_jsonb(v_expense) else null end
  );
end;
$$;

-- 8. Remove Storage receipts belonging to expired groups before deleting the groups.
create or replace function public.purge_deleted_groups() returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_ids uuid[];
  v_count integer := 0;
begin
  select array_agg(id) into v_ids
  from public.groups
  where deleted_at < now() - interval '30 days';

  if coalesce(array_length(v_ids, 1), 0) > 0 then
    delete from storage.objects
    where bucket_id = 'receipts'
      and (storage.foldername(name))[1] = any (select id::text from unnest(v_ids) as id);
    delete from public.groups where id = any (v_ids);
    get diagnostics v_count = row_count;
  end if;

  delete from public.former_members f where not exists (select 1 from public.groups g where g.id = f.group_id);
  return v_count;
end;
$$;

-- 9. Explicit function execution permissions.
revoke execute on function public.guard_group_members_update() from public, anon, authenticated;
revoke execute on function public.guard_immutable_group_id() from public, anon, authenticated;
revoke execute on function public.guard_groups_update() from public, anon, authenticated;
revoke execute on function public.guard_locked_collection() from public, anon, authenticated;
revoke execute on function public.purge_deleted_groups() from public, anon, authenticated;
revoke execute on function public.public_group(text) from public, anon, authenticated;
revoke execute on function public.append_expense_photo(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.set_duty_record(uuid, uuid, text, text, uuid[]) from public, anon, authenticated;
revoke execute on function public.record_payment_atomic(uuid, uuid, uuid, bigint, text, date, uuid) from public, anon, authenticated;
revoke execute on function public.create_family_event_atomic(uuid, text, uuid, date, text, bigint, boolean, text) from public, anon, authenticated;
revoke execute on function public.delete_family_event_atomic(uuid, uuid) from public, anon, authenticated;

grant execute on function public.public_group(text) to anon, authenticated;
grant execute on function public.append_expense_photo(uuid, uuid, text) to authenticated;
grant execute on function public.set_duty_record(uuid, uuid, text, text, uuid[]) to authenticated;
grant execute on function public.record_payment_atomic(uuid, uuid, uuid, bigint, text, date, uuid) to authenticated;
grant execute on function public.create_family_event_atomic(uuid, text, uuid, date, text, bigint, boolean, text) to authenticated;
grant execute on function public.delete_family_event_atomic(uuid, uuid) to authenticated;
