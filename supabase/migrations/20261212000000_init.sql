-- Trưởng Thôn: first schema.
-- Every table has row level security on. Households and the public see data only through the
-- public_* functions at the end, which never return names or phone numbers.

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Same idea as houseNumberKey() in src/core/house-number.ts: case and spaces do not make a new house.
create or replace function public.house_key(p_house_no text) returns text
language sql immutable as $$
  select lower(regexp_replace(btrim(p_house_no), '\s+', ' ', 'g'));
$$;

-- A poll's choices: 2 to 6, each 1 to 60 characters (pollSchema in src/core/schemas.ts).
create or replace function public.valid_poll_options(p_options text[]) returns boolean
language sql immutable as $$
  select coalesce(array_length(p_options, 1) between 2 and 6, false)
     and not exists (select 1 from unnest(p_options) o where o is null or char_length(btrim(o)) not between 1 and 60);
$$;

-- 16 hex characters (64 random bits) for public links and invitations; hard to guess.
create or replace function public.random_slug() returns text
language sql volatile as $$
  select substr(replace(gen_random_uuid()::text, '-', ''), 1, 16);
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique default public.random_slug(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  area text not null default '' check (char_length(area) <= 80),
  code text not null check (code ~ '^[A-Z0-9]{2,6}$'),
  bank_bin text check (bank_bin ~ '^[0-9]{6}$'),
  account_no text check (account_no ~ '^[0-9A-Za-z]{4,19}$'),
  account_name text check (char_length(account_name) <= 80),
  -- The leader confirmed the households were told what the group keeps. Needed before the first household.
  household_notice_at timestamptz,
  household_notice_by uuid references auth.users (id) on delete set null,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('leader', 'helper')),
  display_name text not null default '' check (char_length(display_name) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_id, user_id)
);
create unique index group_members_one_leader on public.group_members (group_id) where role = 'leader';
create index group_members_user on public.group_members (user_id);

-- Helpers taken off a group, so the app can tell them "you are no longer in this group"
-- instead of "group not found". Only the functions and triggers below touch it.
create table public.former_members (
  group_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  removed_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  kind text not null check (kind in ('helper', 'leadership')),
  token text not null unique default public.random_slug(),
  -- For a leadership hand-over: the helper who must accept.
  target_user_id uuid references auth.users (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade,
  accepted_by uuid references auth.users (id) on delete set null,
  accepted_at timestamptz,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index invitations_group on public.invitations (group_id);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  house_no text not null check (char_length(btrim(house_no)) between 1 and 40),
  name text not null default '' check (char_length(name) <= 80),
  phone text check (phone ~ '^0[0-9]{9,10}$'),
  proxy_phone text check (proxy_phone ~ '^0[0-9]{9,10}$'),
  note text not null default '' check (char_length(note) <= 100),
  consent_at timestamptz,
  consent_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index households_house_no on public.households (group_id, public.house_key(house_no));

-- A collection by meter reading as the leader set it up ("Tiền nước"). Each month copies its unit and charges.
create table public.meter_templates (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  unit text not null check (char_length(btrim(unit)) between 1 and 20),
  -- [{name, amount, basis: perUnit|perHouse, fee}], at most 10. Shape checked in src/core/schemas.ts.
  charges jsonb not null default '[]'::jsonb
    check (jsonb_typeof(charges) = 'array' and jsonb_array_length(charges) <= 10),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index meter_templates_group on public.meter_templates (group_id);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  kind text not null check (kind in ('fixed', 'voluntary', 'meter')),
  fixed_amount bigint check (fixed_amount between 1000 and 100000000),
  due_on date,
  show_amounts boolean not null default false,
  locked_at timestamptz,
  -- Only for kind 'meter': what the month was made from, its own copy of unit and charges, and its bills.
  template_id uuid references public.meter_templates (id) on delete set null,
  unit text check (char_length(btrim(unit)) between 1 and 20),
  charges jsonb check (jsonb_typeof(charges) = 'array' and jsonb_array_length(charges) <= 10),
  bill_amount bigint check (bill_amount between 1 and 100000000),
  other_bills bigint check (other_bills between 0 and 100000000),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind <> 'fixed' or fixed_amount is not null),
  check ((kind = 'meter') = (unit is not null and charges is not null))
);
create index collections_group on public.collections (group_id, created_at desc);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  collection_id uuid not null references public.collections (id) on delete cascade,
  -- Set to null when the household is deleted; house_no stays so totals do not change.
  household_id uuid references public.households (id) on delete set null,
  house_no text not null,
  amount bigint not null check (amount between 1000 and 100000000),
  method text not null check (method in ('cash', 'transfer')),
  paid_on date not null default current_date,
  recorded_by uuid references auth.users (id) on delete set null,
  edit_count integer not null default 0,
  -- Made on the phone, so a payment recorded offline is not saved twice when it is sent again.
  client_id uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index payments_one_per_household on public.payments (collection_id, household_id)
  where household_id is not null;
create index payments_collection on public.payments (collection_id);

create table public.exemptions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  collection_id uuid not null references public.collections (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  marked_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (collection_id, household_id)
);

-- One house's old and new meter readings in one month.
create table public.meter_readings (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  collection_id uuid not null references public.collections (id) on delete cascade,
  -- Set to null when the household is deleted; house_no stays so the month's sums do not change.
  household_id uuid references public.households (id) on delete set null,
  house_no text not null,
  prev bigint check (prev between 0 and 99999999),
  curr bigint check (curr between 0 and 99999999),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (prev is null or curr is null or curr >= prev)
);
create unique index meter_readings_one_per_household on public.meter_readings (collection_id, household_id)
  where household_id is not null;
create index meter_readings_collection on public.meter_readings (collection_id);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  collection_id uuid not null references public.collections (id) on delete cascade,
  amount bigint not null check (amount between 1000 and 100000000),
  note text not null check (char_length(btrim(note)) between 1 and 200),
  spent_on date not null default current_date,
  photo_paths text[] not null default '{}' check (coalesce(array_length(photo_paths, 1), 0) <= 3),
  recorded_by uuid references auth.users (id) on delete set null,
  edit_count integer not null default 0,
  client_id uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index expenses_collection on public.expenses (collection_id);

create table public.notices (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text not null default '' check (char_length(body) <= 2000),
  meeting_at timestamptz,
  needs_ack boolean not null default false,
  posted_by uuid references auth.users (id) on delete set null,
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notices_group on public.notices (group_id, created_at desc);

create table public.acknowledgements (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  notice_id uuid not null references public.notices (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  method text not null check (method in ('self', 'in_person')),
  recorded_by uuid references auth.users (id) on delete set null,
  client_id uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (notice_id, household_id)
);

-- Wrong "4 số cuối" tries, kept only to apply the 10-minute wait.
create table public.ack_attempts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  failed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ack_attempts_household on public.ack_attempts (household_id, failed_at desc);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  actor uuid references auth.users (id) on delete set null,
  entity text not null,
  entity_id uuid not null,
  action text not null check (action in ('insert', 'update', 'delete')),
  old_value jsonb,
  new_value jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index audit_log_entity on public.audit_log (entity_id, created_at desc);

-- Việc chung (docs/features/viec-chung.md)

-- A question every house answers once ("Lấy ý kiến").
create table public.polls (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  question text not null check (char_length(btrim(question)) between 1 and 160),
  note text not null default '' check (char_length(note) <= 500),
  options text[] not null check (public.valid_poll_options(options)),
  closes_on date,
  closed_at timestamptz,
  show_results boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index polls_group on public.polls (group_id, created_at desc);

-- One answer per house. The house number is kept so the answer still counts after the house leaves.
create table public.poll_votes (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  poll_id uuid not null references public.polls (id) on delete cascade,
  household_id uuid references public.households (id) on delete set null,
  house_no text not null default '',
  option smallint not null check (option between 0 and 5),
  method text not null check (method in ('self', 'in_person')),
  recorded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (poll_id, household_id)
);

-- Houses take turns ("Lịch trực"). Turns are worked out on the phone (src/core/duty.ts);
-- only the changed turns and the turns marked done are stored, as [{"on": "2026-12-14", "householdIds": [...]}].
create table public.duty_rosters (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  start_on date not null,
  every_weeks smallint not null check (every_weeks in (1, 2, 4)),
  houses_per_turn smallint not null check (houses_per_turn between 1 and 5),
  skip_ids uuid[] not null default '{}',
  changes jsonb not null default '[]' check (jsonb_typeof(changes) = 'array'),
  done jsonb not null default '[]' check (jsonb_typeof(done) = 'array'),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index duty_rosters_group on public.duty_rosters (group_id);

-- The book of funerals and celebrations ("Sổ hiếu hỉ"). Only the leader and helpers read it.
create table public.family_events (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  kind text not null check (kind in ('mourning', 'celebration')),
  household_id uuid references public.households (id) on delete set null,
  house_no text not null default '',
  happened_on date not null,
  note text not null default '' check (char_length(note) <= 100),
  amount bigint check (amount between 1000 and 100000000),
  -- The fund spending written with it, when the gift came from the fund.
  expense_id uuid references public.expenses (id) on delete set null,
  recorded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index family_events_group on public.family_events (group_id, happened_on desc);

do $$
declare t text;
begin
  foreach t in array array['groups', 'group_members', 'invitations', 'households', 'meter_templates', 'collections',
    'payments', 'exemptions', 'meter_readings', 'expenses', 'notices', 'acknowledgements', 'ack_attempts', 'audit_log',
    'polls', 'poll_votes', 'duty_rosters', 'family_events']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
      t || '_updated_at', t);
  end loop;
end;
$$;
-- former_members: no policy on purpose. Only group_status and its trigger touch it.
alter table public.former_members enable row level security;

-- ---------------------------------------------------------------------------
-- Membership checks used by the policies
-- ---------------------------------------------------------------------------

create or replace function public.member_role(p_group_id uuid) returns text
language sql stable security definer set search_path = public as $$
  select m.role
  from public.group_members m
  join public.groups g on g.id = m.group_id and g.deleted_at is null
  where m.group_id = p_group_id and m.user_id = auth.uid();
$$;

-- What a signed-in person may know about a group they open: 'member', 'removed' (they were a
-- helper there and were taken off), or 'not_found'. Says nothing else about the group.
create or replace function public.group_status(p_group_id uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when public.member_role(p_group_id) is not null then 'member'
    when exists (
      select 1 from public.former_members f
      join public.groups g on g.id = f.group_id and g.deleted_at is null
      where f.group_id = p_group_id and f.user_id = auth.uid()
    ) then 'removed'
    else 'not_found'
  end;
$$;

-- Keeps former_members in step: a helper row deleted while the group still exists is remembered,
-- and joining again forgets it.
create or replace function public.track_former_members() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    if old.role = 'helper' and exists (select 1 from public.groups where id = old.group_id) then
      insert into public.former_members (group_id, user_id) values (old.group_id, old.user_id)
      on conflict (group_id, user_id) do update set removed_at = now();
    end if;
    return old;
  end if;
  delete from public.former_members where group_id = new.group_id and user_id = new.user_id;
  return new;
end;
$$;
create trigger group_members_former after insert or delete on public.group_members
  for each row execute function public.track_former_members();

create or replace function public.is_member(p_group_id uuid) returns boolean
language sql stable as $$ select public.member_role(p_group_id) is not null; $$;

create or replace function public.is_leader(p_group_id uuid) returns boolean
language sql stable as $$ select public.member_role(p_group_id) = 'leader'; $$;

-- ---------------------------------------------------------------------------
-- Policies. Matches can() in src/core/roles.ts.
-- ---------------------------------------------------------------------------

create policy groups_read on public.groups for select to authenticated using (public.is_member(id));
create policy groups_edit on public.groups for update to authenticated
  using (public.is_leader(id)) with check (public.is_leader(id));

create policy members_read on public.group_members for select to authenticated using (public.is_member(group_id));
create policy members_remove_helper on public.group_members for delete to authenticated
  using (role = 'helper' and (public.is_leader(group_id) or user_id = auth.uid()));
create policy members_edit_own_name on public.group_members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy invitations_read on public.invitations for select to authenticated
  using (public.is_leader(group_id) or target_user_id = auth.uid());
create policy invitations_create on public.invitations for insert to authenticated
  with check (public.is_leader(group_id) and created_by = auth.uid());
create policy invitations_delete on public.invitations for delete to authenticated using (public.is_leader(group_id));

create policy households_read on public.households for select to authenticated using (public.is_member(group_id));
create policy households_create on public.households for insert to authenticated with check (public.is_member(group_id));
create policy households_edit on public.households for update to authenticated
  using (public.is_member(group_id)) with check (public.is_member(group_id));
create policy households_delete on public.households for delete to authenticated using (public.is_leader(group_id));

create policy collections_read on public.collections for select to authenticated using (public.is_member(group_id));
create policy collections_create on public.collections for insert to authenticated
  with check (public.is_member(group_id) and created_by = auth.uid());
create policy collections_edit on public.collections for update to authenticated
  using (public.is_member(group_id)) with check (public.is_member(group_id));
create policy collections_delete on public.collections for delete to authenticated using (public.is_leader(group_id));

create policy meter_templates_read on public.meter_templates for select to authenticated using (public.is_member(group_id));
create policy meter_templates_create on public.meter_templates for insert to authenticated
  with check (public.is_leader(group_id) and created_by = auth.uid());
create policy meter_templates_edit on public.meter_templates for update to authenticated
  using (public.is_leader(group_id)) with check (public.is_leader(group_id));
create policy meter_templates_delete on public.meter_templates for delete to authenticated using (public.is_leader(group_id));

create policy meter_readings_read on public.meter_readings for select to authenticated using (public.is_member(group_id));
create policy meter_readings_create on public.meter_readings for insert to authenticated with check (public.is_member(group_id));
create policy meter_readings_edit on public.meter_readings for update to authenticated
  using (public.is_member(group_id)) with check (public.is_member(group_id));
create policy meter_readings_delete on public.meter_readings for delete to authenticated using (public.is_member(group_id));

create policy payments_read on public.payments for select to authenticated using (public.is_member(group_id));
create policy payments_create on public.payments for insert to authenticated
  with check (public.is_member(group_id) and recorded_by = auth.uid());
create policy payments_edit on public.payments for update to authenticated
  using (public.is_member(group_id)) with check (public.is_member(group_id));
create policy payments_delete on public.payments for delete to authenticated using (public.is_leader(group_id));

create policy exemptions_read on public.exemptions for select to authenticated using (public.is_member(group_id));
create policy exemptions_create on public.exemptions for insert to authenticated
  with check (public.is_member(group_id) and marked_by = auth.uid());
create policy exemptions_delete on public.exemptions for delete to authenticated using (public.is_member(group_id));

create policy expenses_read on public.expenses for select to authenticated using (public.is_member(group_id));
create policy expenses_create on public.expenses for insert to authenticated
  with check (public.is_member(group_id) and recorded_by = auth.uid());
create policy expenses_edit on public.expenses for update to authenticated
  using (public.is_member(group_id)) with check (public.is_member(group_id));
create policy expenses_delete on public.expenses for delete to authenticated using (public.is_leader(group_id));

create policy notices_read on public.notices for select to authenticated using (public.is_member(group_id));
create policy notices_create on public.notices for insert to authenticated
  with check (public.is_member(group_id) and posted_by = auth.uid());
create policy notices_edit on public.notices for update to authenticated
  using (public.is_member(group_id)) with check (public.is_member(group_id));
create policy notices_delete on public.notices for delete to authenticated using (public.is_leader(group_id));

create policy acks_read on public.acknowledgements for select to authenticated using (public.is_member(group_id));
create policy acks_in_person on public.acknowledgements for insert to authenticated
  with check (public.is_member(group_id) and method = 'in_person' and recorded_by = auth.uid());

create policy audit_read on public.audit_log for select to authenticated using (public.is_member(group_id));

-- Helpers can do everything here except delete (roles table in docs/features/viec-chung.md).
create policy polls_read on public.polls for select to authenticated using (public.is_member(group_id));
create policy polls_create on public.polls for insert to authenticated
  with check (public.is_member(group_id) and created_by = auth.uid());
create policy polls_edit on public.polls for update to authenticated
  using (public.is_member(group_id)) with check (public.is_member(group_id));
create policy polls_delete on public.polls for delete to authenticated using (public.is_leader(group_id));

create policy poll_votes_read on public.poll_votes for select to authenticated using (public.is_member(group_id));
-- Members write only answers given in person; a house's own answer goes through public_vote().
create policy poll_votes_in_person on public.poll_votes for insert to authenticated
  with check (public.is_member(group_id) and method = 'in_person' and recorded_by = auth.uid());
create policy poll_votes_edit on public.poll_votes for update to authenticated
  using (public.is_member(group_id))
  with check (public.is_member(group_id) and method = 'in_person' and recorded_by = auth.uid());
create policy poll_votes_delete on public.poll_votes for delete to authenticated using (public.is_member(group_id));

create policy duty_rosters_read on public.duty_rosters for select to authenticated using (public.is_member(group_id));
create policy duty_rosters_create on public.duty_rosters for insert to authenticated
  with check (public.is_member(group_id) and created_by = auth.uid());
create policy duty_rosters_edit on public.duty_rosters for update to authenticated
  using (public.is_member(group_id)) with check (public.is_member(group_id));
create policy duty_rosters_delete on public.duty_rosters for delete to authenticated using (public.is_leader(group_id));

create policy family_events_read on public.family_events for select to authenticated using (public.is_member(group_id));
create policy family_events_create on public.family_events for insert to authenticated
  with check (public.is_member(group_id) and recorded_by = auth.uid());
create policy family_events_delete on public.family_events for delete to authenticated using (public.is_leader(group_id));
-- ack_attempts: no policy on purpose. Only the security definer functions below touch it.

-- ---------------------------------------------------------------------------
-- Rules the policies cannot express
-- ---------------------------------------------------------------------------

-- A row's group must match its parent's group, so nobody files a payment under another group's collection.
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
  if tg_table_name = 'acknowledgements' then
    select group_id into v_group from public.notices where id = new.notice_id;
  else
    select group_id into v_group from public.collections where id = new.collection_id;
  end if;
  if v_group is distinct from new.group_id then raise exception 'wrong_group' using errcode = 'P0001'; end if;
  if tg_table_name <> 'expenses' then
    if new.household_id is not null then
      select group_id into v_group from public.households where id = new.household_id;
      if v_group is distinct from new.group_id then raise exception 'wrong_group' using errcode = 'P0001'; end if;
    end if;
  end if;
  return new;
end;
$$;

create trigger payments_same_group before insert or update on public.payments
  for each row execute function public.check_same_group();
create trigger exemptions_same_group before insert or update on public.exemptions
  for each row execute function public.check_same_group();
create trigger expenses_same_group before insert or update on public.expenses
  for each row execute function public.check_same_group();
create trigger acks_same_group before insert or update on public.acknowledgements
  for each row execute function public.check_same_group();
create trigger collections_same_group before insert or update on public.collections
  for each row execute function public.check_same_group();
create trigger meter_readings_same_group before insert or update on public.meter_readings
  for each row execute function public.check_same_group();

-- The same check for Việc chung: a vote's poll and house, an entry's house and spending, a rota's houses.
create or replace function public.check_same_group_community() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_group uuid;
begin
  if tg_table_name = 'poll_votes' then
    select group_id into v_group from public.polls where id = new.poll_id;
    if v_group is distinct from new.group_id then raise exception 'wrong_group' using errcode = 'P0001'; end if;
    if new.option >= (select array_length(options, 1) from public.polls where id = new.poll_id) then
      raise exception 'invalid_input' using errcode = 'P0001';
    end if;
  end if;
  if tg_table_name = 'duty_rosters' then
    if exists (select 1 from unnest(new.skip_ids) s
               where not exists (select 1 from public.households h where h.id = s and h.group_id = new.group_id)) then
      raise exception 'wrong_group' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if tg_table_name = 'family_events' then
    if new.expense_id is not null then
      select group_id into v_group from public.expenses where id = new.expense_id;
      if v_group is distinct from new.group_id then raise exception 'wrong_group' using errcode = 'P0001'; end if;
    end if;
  end if;
  if new.household_id is not null then
    select group_id into v_group from public.households where id = new.household_id;
    if v_group is distinct from new.group_id then raise exception 'wrong_group' using errcode = 'P0001'; end if;
  end if;
  return new;
end;
$$;
create trigger poll_votes_same_group before insert or update on public.poll_votes
  for each row execute function public.check_same_group_community();
create trigger duty_rosters_same_group before insert or update on public.duty_rosters
  for each row execute function public.check_same_group_community();
create trigger family_events_same_group before insert or update on public.family_events
  for each row execute function public.check_same_group_community();

-- Payments copy the house number at the time of recording (shown as "Hộ đã rời" later).
create or replace function public.fill_payment_house_no() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.household_id is not null then
    select house_no into new.house_no from public.households where id = new.household_id;
  end if;
  return new;
end;
$$;
create trigger payments_house_no before insert on public.payments
  for each row execute function public.fill_payment_house_no();
create trigger meter_readings_house_no before insert on public.meter_readings
  for each row execute function public.fill_payment_house_no();
create trigger poll_votes_house_no before insert or update on public.poll_votes
  for each row execute function public.fill_payment_house_no();
create trigger family_events_house_no before insert on public.family_events
  for each row execute function public.fill_payment_house_no();

-- A locked collection takes no new payments, expenses or exemptions; only the leader unlocks it.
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
  select locked_at into v_locked from public.collections
  where id = coalesce(new.collection_id, old.collection_id);
  if v_locked is not null then raise exception 'collection_locked' using errcode = 'P0001'; end if;
  return coalesce(new, old);
end;
$$;
create trigger collections_unlock before update on public.collections
  for each row execute function public.guard_locked_collection();
create trigger payments_locked before insert or update or delete on public.payments
  for each row execute function public.guard_locked_collection();
create trigger expenses_locked before insert or update or delete on public.expenses
  for each row execute function public.guard_locked_collection();
create trigger exemptions_locked before insert or delete on public.exemptions
  for each row execute function public.guard_locked_collection();
create trigger meter_readings_locked before insert or update or delete on public.meter_readings
  for each row execute function public.guard_locked_collection();

-- Limits from the spec.
create or replace function public.guard_limits() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Separate branches: plpgsql cannot read new.role on a households row, even behind an "and".
  if tg_table_name = 'households' then
    if (select household_notice_at from public.groups where id = new.group_id) is null then
      raise exception 'household_notice_needed' using errcode = 'P0001';
    end if;
    if (select count(*) from public.households where group_id = new.group_id) >= 2000 then
      raise exception 'limit_households' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if tg_table_name = 'meter_templates' then
    if (select count(*) from public.meter_templates where group_id = new.group_id) >= 20 then
      raise exception 'limit_meter_templates' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if tg_table_name = 'duty_rosters' then
    if (select count(*) from public.duty_rosters where group_id = new.group_id) >= 10 then
      raise exception 'limit_rosters' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if new.role = 'helper' and
     (select count(*) from public.group_members where group_id = new.group_id and role = 'helper') >= 10 then
    raise exception 'limit_helpers' using errcode = 'P0001';
  end if;
  if (select count(*) from public.group_members m join public.groups g on g.id = m.group_id
      where m.user_id = new.user_id and g.deleted_at is null) >= 3 then
    raise exception 'limit_groups' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger households_limit before insert on public.households
  for each row execute function public.guard_limits();
create trigger group_members_limit before insert on public.group_members
  for each row execute function public.guard_limits();
create trigger meter_templates_limit before insert on public.meter_templates
  for each row execute function public.guard_limits();
create trigger duty_rosters_limit before insert on public.duty_rosters
  for each row execute function public.guard_limits();

-- Telling households: the leader sets household_notice_at once; the time and who did it come from here,
-- and neither can be changed afterwards.
create or replace function public.stamp_household_notice() returns trigger
language plpgsql as $$
begin
  if old.household_notice_at is not null then
    new.household_notice_at := old.household_notice_at;
    new.household_notice_by := old.household_notice_by;
  elsif new.household_notice_at is not null then
    new.household_notice_at := now();
    new.household_notice_by := auth.uid();
  else
    new.household_notice_by := null;
  end if;
  return new;
end;
$$;
create trigger groups_household_notice before update on public.groups
  for each row execute function public.stamp_household_notice();

-- Notices: the public page says "Đã sửa lúc …" after an edit.
create or replace function public.mark_notice_edited() returns trigger
language plpgsql as $$
begin
  if (new.title, new.body, new.meeting_at) is distinct from (old.title, old.body, old.meeting_at) then
    new.edited_at := now();
  end if;
  return new;
end;
$$;
create trigger notices_edited before update on public.notices
  for each row execute function public.mark_notice_edited();

-- Money records keep a trail: who, when, old value, new value.
create or replace function public.audit_money() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if (to_jsonb(new) - 'updated_at' - 'edit_count') is distinct from (to_jsonb(old) - 'updated_at' - 'edit_count') then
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
create trigger payments_audit_change before update on public.payments
  for each row execute function public.audit_money();
create trigger payments_audit_insert after insert on public.payments
  for each row execute function public.audit_money();
create trigger payments_audit_delete after delete on public.payments
  for each row execute function public.audit_money();
create trigger expenses_audit_change before update on public.expenses
  for each row execute function public.audit_money();
create trigger expenses_audit_insert after insert on public.expenses
  for each row execute function public.audit_money();
create trigger expenses_audit_delete after delete on public.expenses
  for each row execute function public.audit_money();

-- ---------------------------------------------------------------------------
-- Actions for signed-in users
-- ---------------------------------------------------------------------------

create or replace function public.create_group(
  p_name text, p_area text, p_code text, p_bank_bin text, p_account_no text, p_account_name text,
  p_display_name text
) returns public.groups
language plpgsql security definer set search_path = public as $$
declare v_group public.groups;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  insert into public.groups (name, area, code, bank_bin, account_no, account_name)
  values (btrim(p_name), coalesce(btrim(p_area), ''), upper(btrim(p_code)), p_bank_bin, p_account_no, p_account_name)
  returning * into v_group;
  insert into public.group_members (group_id, user_id, role, display_name)
  values (v_group.id, auth.uid(), 'leader', coalesce(p_display_name, ''));
  return v_group;
end;
$$;

create or replace function public.accept_invitation(p_token text, p_display_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_inv public.invitations;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  select i.* into v_inv from public.invitations i
  join public.groups g on g.id = i.group_id and g.deleted_at is null
  where i.token = p_token and i.accepted_at is null and i.expires_at > now()
  for update of i;
  if not found then raise exception 'invitation_invalid' using errcode = 'P0001'; end if;

  if v_inv.kind = 'helper' then
    insert into public.group_members (group_id, user_id, role, display_name)
    values (v_inv.group_id, auth.uid(), 'helper', coalesce(p_display_name, ''))
    on conflict (group_id, user_id) do nothing;
  else
    if v_inv.target_user_id is distinct from auth.uid() then
      raise exception 'invitation_invalid' using errcode = 'P0001';
    end if;
    -- The old leader becomes a helper, then the new leader takes over.
    update public.group_members set role = 'helper' where group_id = v_inv.group_id and role = 'leader';
    update public.group_members set role = 'leader' where group_id = v_inv.group_id and user_id = auth.uid();
  end if;

  update public.invitations set accepted_by = auth.uid(), accepted_at = now() where id = v_inv.id;
  return v_inv.group_id;
end;
$$;

-- What the person who opens a helper invite link sees before joining. Non-members cannot read invitations,
-- so this hands back only the group's name and the leader's name, and only for a link still open.
create or replace function public.invitation_preview(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'groupName', g.name,
    'leaderName', coalesce((select m.display_name from public.group_members m
                            where m.group_id = g.id and m.role = 'leader'), ''))
  from public.invitations i
  join public.groups g on g.id = i.group_id and g.deleted_at is null
  where i.token = p_token and i.kind = 'helper' and i.accepted_at is null and i.expires_at > now();
$$;

create or replace function public.offer_leadership(p_group_id uuid, p_helper_user_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_token text;
begin
  if not public.is_leader(p_group_id) then raise exception 'leader_only' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.group_members
                 where group_id = p_group_id and user_id = p_helper_user_id and role = 'helper') then
    raise exception 'not_a_helper' using errcode = 'P0001';
  end if;
  delete from public.invitations where group_id = p_group_id and kind = 'leadership' and accepted_at is null;
  insert into public.invitations (group_id, kind, target_user_id, created_by)
  values (p_group_id, 'leadership', p_helper_user_id, auth.uid())
  returning token into v_token;
  return v_token;
end;
$$;

-- The leader must type the group's name. The public page goes dark at once; data stays 30 days.
create or replace function public.delete_group(p_group_id uuid, p_confirm_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_leader(p_group_id) then raise exception 'leader_only' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.groups where id = p_group_id and btrim(name) = btrim(p_confirm_name)) then
    raise exception 'confirm_name_mismatch' using errcode = 'P0001';
  end if;
  update public.groups set deleted_at = now() where id = p_group_id;
end;
$$;

create or replace function public.restore_group(p_group_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.group_members m join public.groups g on g.id = m.group_id
                 where m.group_id = p_group_id and m.user_id = auth.uid() and m.role = 'leader'
                   and g.deleted_at > now() - interval '30 days') then
    raise exception 'leader_only' using errcode = 'P0001';
  end if;
  update public.groups set deleted_at = null where id = p_group_id;
end;
$$;

-- Run daily (scheduled job): removes groups deleted more than 30 days ago.
create or replace function public.purge_deleted_groups() returns integer
language plpgsql security definer set search_path = public as $$
declare v_count integer;
begin
  delete from public.groups where deleted_at < now() - interval '30 days';
  get diagnostics v_count = row_count;
  delete from public.former_members f where not exists (select 1 from public.groups g where g.id = f.group_id);
  return v_count;
end;
$$;
revoke execute on function public.purge_deleted_groups() from public, anon, authenticated;

-- A new month from a saved meter collection: copies its unit and charges, and takes each house's
-- old reading from the latest month made from it. Members only (leader or helper), checked by the policies.
create or replace function public.create_meter_month(p_template_id uuid, p_name text) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_template public.meter_templates;
  v_last uuid;
  v_id uuid;
begin
  select * into v_template from public.meter_templates where id = p_template_id;
  if v_template.id is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  select id into v_last from public.collections
  where template_id = p_template_id order by created_at desc limit 1;
  insert into public.collections (group_id, name, kind, show_amounts, template_id, unit, charges, created_by)
  values (v_template.group_id, btrim(p_name), 'meter', true, v_template.id, v_template.unit, v_template.charges, auth.uid())
  returning id into v_id;
  insert into public.meter_readings (group_id, collection_id, household_id, house_no, prev)
  select v_template.group_id, v_id, h.id, h.house_no,
         (select coalesce(r.curr, r.prev) from public.meter_readings r
          where r.collection_id = v_last and r.household_id = h.id)
  from public.households h where h.group_id = v_template.group_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Public page: anyone with the link. House numbers only, never names or phones.
-- ---------------------------------------------------------------------------

-- Same rule as pollIsOpen() in src/core/poll.ts: not closed by hand and the last day not passed, in Vietnam time.
create or replace function public.poll_is_open(p_closes_on date, p_closed_at timestamptz) returns boolean
language sql stable as $$
  select p_closed_at is null and (p_closes_on is null or p_closes_on >= (now() at time zone 'Asia/Ho_Chi_Minh')::date);
$$;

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
        'locked', c.locked_at is not null,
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
        'spent', coalesce((select sum(e.amount) from public.expenses e where e.collection_id = c.id), 0),
        'contributions', coalesce((
          select jsonb_agg(jsonb_build_object(
            'houseNo', p.house_no,
            'left', p.household_id is null,
            'amount', case when c.show_amounts and c.kind in ('fixed', 'meter') then p.amount end,
            'editCount', p.edit_count,
            'updatedAt', p.updated_at))
          from public.payments p where p.collection_id = c.id), '[]'::jsonb),
        -- Exempt households are left out entirely: who is exempt stays with the leader and helpers.
        'expenses', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', e.id, 'amount', e.amount, 'note', e.note, 'spentOn', e.spent_on,
            'photoPaths', e.photo_paths, 'editCount', e.edit_count, 'updatedAt', e.updated_at)
            order by e.spent_on desc)
          from public.expenses e where e.collection_id = c.id), '[]'::jsonb)
      ) order by c.created_at desc)
      from public.collections c where c.group_id = g.id), '[]'::jsonb),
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

-- The one way a household proves it is that house, shared by "đã biết" and polls:
-- the last 4 digits of its phone, 5 wrong tries wait 10 minutes, consent the first time.
-- Returns null when the house is confirmed, otherwise the status for the page.
create or replace function public.check_house(
  p_household public.households, p_last_four text, p_consent boolean, p_consent_version text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_fails integer;
  v_last_fail timestamptz;
begin
  if p_household.phone is null and p_household.proxy_phone is null then
    return jsonb_build_object('status', 'noPhone');
  end if;

  select count(*), max(failed_at) into v_fails, v_last_fail from public.ack_attempts
  where household_id = p_household.id and failed_at > now() - interval '10 minutes';
  if v_fails >= 5 then
    return jsonb_build_object('status', 'locked', 'until', v_last_fail + interval '10 minutes');
  end if;

  if p_last_four !~ '^[0-9]{4}$' or not (
       coalesce(right(p_household.phone, 4) = p_last_four, false) or
       coalesce(right(p_household.proxy_phone, 4) = p_last_four, false)) then
    insert into public.ack_attempts (household_id) values (p_household.id);
    return jsonb_build_object('status', 'wrong', 'triesLeft', greatest(0, 4 - v_fails));
  end if;

  if p_household.consent_at is null then
    if not coalesce(p_consent, false) then return jsonb_build_object('status', 'needsConsent'); end if;
    update public.households set consent_at = now(), consent_version = p_consent_version where id = p_household.id;
  end if;

  delete from public.ack_attempts where household_id = p_household.id;
  return null;
end;
$$;

-- "Nhà tôi đã biết". Returns one status word the page turns into a sentence.
create or replace function public.public_acknowledge(
  p_slug text, p_notice_id uuid, p_household_id uuid, p_last_four text, p_consent boolean, p_consent_version text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_household public.households;
  v_group_id uuid;
  v_problem jsonb;
begin
  select g.id into v_group_id from public.groups g where g.slug = p_slug and g.deleted_at is null;
  if v_group_id is null or not exists (
    select 1 from public.notices n where n.id = p_notice_id and n.group_id = v_group_id and n.needs_ack) then
    return jsonb_build_object('status', 'notFound');
  end if;
  select * into v_household from public.households where id = p_household_id and group_id = v_group_id;
  if not found then return jsonb_build_object('status', 'notFound'); end if;

  v_problem := public.check_house(v_household, p_last_four, p_consent, p_consent_version);
  if v_problem is not null then return v_problem; end if;

  insert into public.acknowledgements (group_id, notice_id, household_id, method)
  values (v_group_id, p_notice_id, p_household_id, 'self')
  on conflict (notice_id, household_id) do nothing;
  return jsonb_build_object('status', 'ok', 'houseNo', v_household.house_no);
end;
$$;

-- A house answers a poll. A new answer replaces the old one while the poll is open.
create or replace function public.public_vote(
  p_slug text, p_poll_id uuid, p_household_id uuid, p_option integer,
  p_last_four text, p_consent boolean, p_consent_version text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_household public.households;
  v_poll public.polls;
  v_problem jsonb;
begin
  select q.* into v_poll from public.polls q join public.groups g on g.id = q.group_id
  where q.id = p_poll_id and g.slug = p_slug and g.deleted_at is null;
  if not found then return jsonb_build_object('status', 'notFound'); end if;
  if not public.poll_is_open(v_poll.closes_on, v_poll.closed_at) then return jsonb_build_object('status', 'closed'); end if;
  if p_option is null or p_option < 0 or p_option >= array_length(v_poll.options, 1) then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  select * into v_household from public.households where id = p_household_id and group_id = v_poll.group_id;
  if not found then return jsonb_build_object('status', 'notFound'); end if;

  v_problem := public.check_house(v_household, p_last_four, p_consent, p_consent_version);
  if v_problem is not null then return v_problem; end if;

  insert into public.poll_votes (group_id, poll_id, household_id, option, method)
  values (v_poll.group_id, p_poll_id, p_household_id, p_option, 'self')
  on conflict (poll_id, household_id)
  do update set option = excluded.option, method = 'self', recorded_by = null;
  return jsonb_build_object('status', 'ok', 'houseNo', v_household.house_no);
end;
$$;

-- Only the functions meant for each audience can be called. Supabase also grants every new function to
-- authenticated, so take it from them too and give back only the ones below.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.public_group(text) to anon, authenticated;
grant execute on function public.public_acknowledge(text, uuid, uuid, text, boolean, text) to anon, authenticated;
grant execute on function public.public_vote(text, uuid, uuid, integer, text, boolean, text) to anon, authenticated;
grant execute on function public.poll_is_open(date, timestamptz) to authenticated;
grant execute on function public.valid_poll_options(text[]) to authenticated;
grant execute on function public.create_group(text, text, text, text, text, text, text) to authenticated;
grant execute on function public.accept_invitation(text, text) to authenticated;
grant execute on function public.invitation_preview(text) to authenticated;
grant execute on function public.offer_leadership(uuid, uuid) to authenticated;
grant execute on function public.delete_group(uuid, text) to authenticated;
grant execute on function public.restore_group(uuid) to authenticated;
grant execute on function public.create_meter_month(uuid, text) to authenticated;
grant execute on function public.member_role(uuid) to authenticated;
grant execute on function public.group_status(uuid) to authenticated;
grant execute on function public.is_member(uuid) to authenticated;
grant execute on function public.is_leader(uuid) to authenticated;
grant execute on function public.house_key(text) to authenticated;
grant execute on function public.random_slug() to authenticated;
revoke execute on function public.purge_deleted_groups() from authenticated;

-- ---------------------------------------------------------------------------
-- Receipt photos: public to read (they show on the group page), members upload into their group's folder.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', true, 307200, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do nothing;

create policy receipts_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy receipts_delete on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and public.is_member(((storage.foldername(name))[1])::uuid));
