-- Add optional per-household baseline readings to meter templates so the first month pre-fills prev.
alter table public.meter_templates
  add column if not exists initial_readings jsonb not null default '{}'::jsonb
  check (jsonb_typeof(initial_readings) = 'object');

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
         coalesce(
           (select coalesce(r.curr, r.prev) from public.meter_readings r
            where r.collection_id = v_last and r.household_id = h.id),
           case
             when (v_template.initial_readings ->> h.id::text) ~ '^[0-9]{1,8}$'
             then (v_template.initial_readings ->> h.id::text)::bigint
             else null
           end
         )
  from public.households h where h.group_id = v_template.group_id;
  return v_id;
end;
$$;
