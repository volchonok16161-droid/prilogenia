
create schema if not exists tmh_test_mileage_internal;
revoke all on schema tmh_test_mileage_internal from public, anon, authenticated;

create table public.tmh_test_mileage_floor (
  series text not null check (series in ('2ЭС5К','3ЭС5К','4ЭС5К')),
  locomotive_number text not null check (locomotive_number ~ '^[1-9][0-9]{0,5}$'),
  minimum_km integer not null check (minimum_km between 0 and 999999999),
  updated_at timestamptz not null default now(),
  primary key (series, locomotive_number)
);
alter table public.tmh_test_mileage_floor enable row level security;
revoke all on public.tmh_test_mileage_floor from public, anon, authenticated;
grant select on public.tmh_test_mileage_floor to authenticated;
create policy tmh_test_mileage_read on public.tmh_test_mileage_floor for select to authenticated
using (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('employee','assistant','developer','admin')));

create table tmh_test_mileage_internal.history (
  event_id bigint generated always as identity primary key,
  series text not null,
  locomotive_number text not null,
  mileage integer not null,
  previous_minimum integer,
  checklist_id uuid,
  owner_id uuid,
  reason text not null,
  recorded_at timestamptz not null default now()
);
alter table tmh_test_mileage_internal.history enable row level security;
revoke all on tmh_test_mileage_internal.history from public, anon, authenticated;
create unique index tmh_test_mileage_event_once on tmh_test_mileage_internal.history(checklist_id,series,locomotive_number,mileage) where checklist_id is not null;

create function tmh_test_mileage_internal.accept_measurement(p_series text,p_number text,p_km integer,p_checklist uuid,p_owner uuid)
returns void language plpgsql security invoker set search_path='' as $$
declare old_min integer;
begin
  if p_series not in ('2ЭС5К','3ЭС5К','4ЭС5К') or p_series is null
     or p_number is null or p_number !~ '^[1-9][0-9]{0,5}$'
     or p_km is null or p_km not between 0 and 999999999 or p_checklist is null then
    raise exception 'TMH_MILEAGE_INVALID' using errcode='23514';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_series||'|'||p_number,0));
  -- An already accepted historical inspection is not a new inspection.
  if exists(select 1 from tmh_test_mileage_internal.history h where h.checklist_id=p_checklist and h.series=p_series and h.locomotive_number=p_number and h.mileage=p_km) then
    return;
  end if;
  select f.minimum_km into old_min from public.tmh_test_mileage_floor f where f.series=p_series and f.locomotive_number=p_number;
  if old_min is not null and p_km<old_min then
    raise exception 'TMH_MILEAGE_BELOW_MINIMUM:%',old_min using errcode='23514';
  end if;
  insert into tmh_test_mileage_internal.history(series,locomotive_number,mileage,previous_minimum,checklist_id,owner_id,reason)
  values(p_series,p_number,p_km,old_min,p_checklist,p_owner,'completed-checklist');
  insert into public.tmh_test_mileage_floor(series,locomotive_number,minimum_km)
  values(p_series,p_number,p_km)
  on conflict(series,locomotive_number) do update set minimum_km=excluded.minimum_km,updated_at=now();
end;
$$;
revoke all on function tmh_test_mileage_internal.accept_measurement(text,text,integer,uuid,uuid) from public,anon,authenticated;

create function tmh_test_mileage_internal.record_completed() returns trigger
language plpgsql security definer set search_path='' as $$
declare st jsonb; mark jsonb; g jsonb; pics jsonb; s text; n text; km text;
begin
  st:=new.payload->'state'; mark:=st->'__tmhMileageV1';
  -- Only the new test client opts into this contract. Legacy/main writes are unchanged.
  if mark->>'version' is distinct from '1' or mark->>'complete' is distinct from 'true' then return new; end if;
  if auth.uid() is distinct from new.owner_id or auth.uid() is null or
     not exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('employee','assistant','developer','admin')) then
    raise exception 'TMH_MILEAGE_AUTH_REQUIRED' using errcode='42501';
  end if;
  if mark->>'percent' is distinct from '100' or mark->>'systemActValid' is distinct from 'true'
     or mark->>'totalFields' is null or mark->>'totalFields' !~ '^[1-9][0-9]{0,6}$'
     or mark->>'filledTotal' is distinct from mark->>'totalFields'
     or st->'__tmhWorkflow'->'act'->>'preparedAt' is null
     or coalesce(st->'__tmhWorkflow'->'systemAct'->>'status','') not in ('none','nevs','both') then
    raise exception 'TMH_MILEAGE_INCOMPLETE' using errcode='23514';
  end if;
  pics:=case when jsonb_typeof(new.payload->'photoManifest')='array' then new.payload->'photoManifest'
             when jsonb_typeof(new.payload->'photos')='array' then new.payload->'photos' else '[]'::jsonb end;
  if not exists(select 1 from jsonb_array_elements(pics) p where p->>'itemId'='__tmh_locomotive_act' and p->>'field'='act_photo') then
    raise exception 'TMH_MILEAGE_ACT_PHOTO_REQUIRED' using errcode='23514';
  end if;
  g:=st->'general';
  s:=translate(upper(regexp_replace(coalesce(g->>'type',''),'\s+','','g')),'ABCEHKMOPTXYЁ','АВСЕНКМОРТХУЕ');
  n:=regexp_replace(coalesce(g->>'number',''),'\s+','','g');
  km:=g->>'mileage';
  if n !~ '^[0-9]{1,6}$' or km is null or km !~ '^[0-9]{1,9}$' then
    raise exception 'TMH_MILEAGE_INVALID' using errcode='23514';
  end if;
  n:=(n::integer)::text;
  perform tmh_test_mileage_internal.accept_measurement(s,n,km::integer,new.id,new.owner_id);
  return new;
end;
$$;
revoke all on function tmh_test_mileage_internal.record_completed() from public,anon,authenticated;
create trigger tmh_test_mileage_on_completed_checklist
after insert or update of payload on public.checklists
for each row execute function tmh_test_mileage_internal.record_completed();

-- Seed only previously saved inspections with exact 100% counts and a registered act photo.
do $$
declare r record;
begin
  for r in
    select c.id,c.owner_id,
      translate(upper(regexp_replace(coalesce(c.payload->'state'->'general'->>'type',''),'\s+','','g')),'ABCEHKMOPTXYЁ','АВСЕНКМОРТХУЕ') as s,
      c.payload->'state'->'general'->>'number' as n,
      c.payload->'state'->'general'->>'mileage' as km
    from public.checklists c
    where c.payload->'stats'->>'completionPercent'='100'
      and c.payload->'stats'->>'filledTotal'=c.payload->'stats'->>'totalFields'
      and c.payload->'stats'->>'totalFields' ~ '^[1-9][0-9]{0,6}$'
      and c.payload->'state'->'__tmhWorkflow'->'act'->>'preparedAt' is not null
      and c.payload->'state'->'__tmhWorkflow'->'systemAct'->>'status' in ('none','nevs','both')
      and exists(select 1 from jsonb_array_elements(case when jsonb_typeof(c.payload->'photos')='array' then c.payload->'photos' when jsonb_typeof(c.payload->'photoManifest')='array' then c.payload->'photoManifest' else '[]'::jsonb end) p where p->>'itemId'='__tmh_locomotive_act' and p->>'field'='act_photo')
    order by case when c.payload->'state'->'general'->>'mileage' ~ '^[0-9]{1,9}$' then (c.payload->'state'->'general'->>'mileage')::integer else -1 end
  loop
    if r.s in ('2ЭС5К','3ЭС5К','4ЭС5К') and r.n ~ '^[0-9]{1,6}$' and r.n::integer>0 and r.km ~ '^[0-9]{1,9}$' then
      perform tmh_test_mileage_internal.accept_measurement(r.s,(r.n::integer)::text,r.km::integer,r.id,r.owner_id);
    end if;
  end loop;
end;
$$;

create function tmh_test_mileage_internal.correct(p_series text,p_number text,p_km integer,p_reason text)
returns integer language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); old_min integer;
begin
  if uid is null or not exists(select 1 from public.profiles p where p.id=uid and p.role='developer')
     or coalesce(auth.jwt()->>'session_id','') !~ '^[0-9a-fA-F-]{36}$' then
    raise exception 'Корректировка доступна только разработчику' using errcode='42501';
  end if;
  if not public.is_auth_session_active_for_user((auth.jwt()->>'session_id')::uuid,uid) then
    raise exception 'Необходима действующая сессия' using errcode='42501';
  end if;
  if p_series not in ('2ЭС5К','3ЭС5К','4ЭС5К') or p_series is null
     or p_number is null or p_number !~ '^[1-9][0-9]{0,5}$'
     or p_km is null or p_km not between 0 and 999999999
     or length(trim(coalesce(p_reason,''))) not between 5 and 500 then
    raise exception 'Укажите корректный пробег и причину изменения' using errcode='23514';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_series||'|'||p_number,0));
  select minimum_km into old_min from public.tmh_test_mileage_floor where series=p_series and locomotive_number=p_number;
  insert into tmh_test_mileage_internal.history(series,locomotive_number,mileage,previous_minimum,owner_id,reason)
  values(p_series,p_number,p_km,old_min,uid,'developer-correction: '||trim(p_reason));
  insert into public.tmh_test_mileage_floor(series,locomotive_number,minimum_km) values(p_series,p_number,p_km)
  on conflict(series,locomotive_number) do update set minimum_km=excluded.minimum_km,updated_at=now();
  return p_km;
end;
$$;
revoke all on function tmh_test_mileage_internal.correct(text,text,integer,text) from public,anon,authenticated;
grant usage on schema tmh_test_mileage_internal to authenticated;
grant execute on function tmh_test_mileage_internal.correct(text,text,integer,text) to authenticated;
create function public.tmh_test_correct_mileage(p_series text,p_number text,p_km integer,p_reason text)
returns integer language sql security invoker set search_path='' as $$
  select tmh_test_mileage_internal.correct(p_series,p_number,p_km,p_reason);
$$;
revoke all on function public.tmh_test_correct_mileage(text,text,integer,text) from public,anon,authenticated;
grant execute on function public.tmh_test_correct_mileage(text,text,integer,text) to authenticated;
