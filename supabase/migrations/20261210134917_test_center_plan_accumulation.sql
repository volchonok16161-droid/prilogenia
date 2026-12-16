-- Isolated test-plan foundation. Existing checklists, live progress and plan JSON are untouched.
create schema tmh_test_center_plan;
revoke all on schema tmh_test_center_plan from public, anon, authenticated;
grant usage on schema tmh_test_center_plan to authenticated;
create table tmh_test_center_plan.centers (
 id integer generated always as identity primary key,
 name text not null unique check(length(name) between 1 and 120)
);
insert into tmh_test_center_plan.centers(name) values ('Карасук'),('Тимашевск');
create table tmh_test_center_plan.locations (
 id integer generated always as identity primary key,
 name text not null unique check(length(name) between 1 and 200),
 center_id integer references tmh_test_center_plan.centers(id)
);
insert into tmh_test_center_plan.locations(name,center_id)
select v.location,c.id from (values ('СЛД-9 КАРАСУК','Карасук'),('СЛД-10 ТИМАШЕВСК-КАВ','Тимашевск')) v(location,center) join tmh_test_center_plan.centers c on c.name=v.center;
create table tmh_test_center_plan.rules (
 code text primary key, title text not null, mode text,
 repairs text[] not null check(cardinality(repairs)>0)
);
insert into tmh_test_center_plan.rules values
 ('bcv','БЦВ','k_mw4vcb4e',array['ТО-2','ТР-1','ТР-2','ТР-3']),
 ('hydro','Гидродемпферы','hydro',array['ТР-1','ТР-2','ТР-3']),
 ('complex','Комплексный','complex',array['ТР-1','ТР-2','ТР-3']),
 ('bi','БИ','bi',array['ТО-2']),
 ('kmb','КМБ','housings',array['ТО-2']),
 ('ondce','ОНДЦЭ',null,array['ТО-2','ТР-1']);
create table tmh_test_center_plan.imports (
 id bigint generated always as identity primary key,
 source_date date not null, file_name text not null check(length(file_name) between 1 and 240),
 sha256 text not null check(sha256 ~ '^[0-9a-f]{64}$'),
 file_size integer not null check(file_size between 1 and 10485760),
 imported_at timestamptz not null default now(), imported_by uuid not null,
 summary jsonb not null default '{}'::jsonb,
 unique(source_date,sha256)
);
create table tmh_test_center_plan.locomotives (
 id bigint generated always as identity primary key,
 series text not null check(series in ('2ЭС5К','3ЭС5К','4ЭС5К')),
 number integer not null check(number between 1 and 999999),
 unique(series,number)
);
create table tmh_test_center_plan.labels (
 id integer generated always as identity primary key,
 title text not null unique check(length(title) between 1 and 1000),
 code text references tmh_test_center_plan.rules(code)
);
create table tmh_test_center_plan.repair_cases (
 id bigint generated always as identity primary key,
 locomotive_id bigint not null references tmh_test_center_plan.locomotives(id),
 event_text text not null default '',
 first_import bigint not null references tmh_test_center_plan.imports(id),
 last_import bigint not null references tmh_test_center_plan.imports(id),
 status text not null default 'active' check(status in ('active','review','closed'))
);
create unique index tmh_plan_one_open_case on tmh_test_center_plan.repair_cases(locomotive_id) where status<>'closed';
create table tmh_test_center_plan.observations (
 id bigint generated always as identity primary key,
 locomotive_id bigint not null references tmh_test_center_plan.locomotives(id),
 case_id bigint not null references tmh_test_center_plan.repair_cases(id),
 from_import bigint not null references tmh_test_center_plan.imports(id),
 to_import bigint references tmh_test_center_plan.imports(id),
 present boolean not null,
 location_id integer not null references tmh_test_center_plan.locations(id),
 center_id integer references tmh_test_center_plan.centers(id),
 depot text not null, repair text not null, event_text text not null, exit_text text not null,
 mileage integer check(mileage between 0 and 999999999),
 source_labels integer[] not null,
 eligible_codes text[] not null,
 needs_review boolean not null default false,
 check(to_import is null or to_import>from_import)
);
create unique index tmh_plan_one_current_observation on tmh_test_center_plan.observations(locomotive_id) where to_import is null;
create index tmh_plan_observation_history on tmh_test_center_plan.observations(locomotive_id,from_import);
create table tmh_test_center_plan.assignments (
 id bigint generated always as identity primary key,
 case_id bigint not null references tmh_test_center_plan.repair_cases(id),
 code text not null references tmh_test_center_plan.rules(code),
 first_import bigint not null references tmh_test_center_plan.imports(id),
 checklist_id uuid references public.checklists(id) on delete set null,
 unique(case_id,code)
);
-- No direct Data API access. All access goes through checked RPCs.
do $$
declare t text;
begin
 for t in select tablename from pg_tables where schemaname='tmh_test_center_plan' loop
  execute format('alter table tmh_test_center_plan.%I enable row level security',t);
  execute format('revoke all on tmh_test_center_plan.%I from public, anon, authenticated',t);
 end loop;
end$$;
create function tmh_test_center_plan.is_developer() returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='developer')
 and public.is_auth_session_active_for_user(nullif(auth.jwt()->>'session_id','')::uuid,auth.uid())
$$;
create function tmh_test_center_plan.classify(t text) returns text
language sql immutable set search_path='' as $$
 select case
 when lower(t) like '%гидродемпфер%' then 'hydro'
 when lower(t) like '%комплексный%' then 'complex'
 when lower(t) ~ '(^|[^а-яё])ондцэ([^а-яё]|$)' then 'ondce'
 when lower(t) ~ '(^|[^а-яё])кмб([^а-яё]|$)' then 'kmb'
 when lower(t) ~ '(^|[^а-яё])бцв([^а-яё]|$)' then 'bcv'
 when lower(t) ~ '(^|[^а-яё])би([^а-яё]|$)' then 'bi'
 else null end
$$;
create function tmh_test_center_plan.repair_codes(t text) returns text[]
language sql immutable set search_path='' as $$
 select coalesce(array_agg(distinct upper(m[1]) order by upper(m[1])),array[]::text[])
 from regexp_matches(upper(replace(replace(t,'–','-'),'—','-')),'(ТО|ТР)[[:space:]]*-[[:space:]]*([0-9]+)','g') raw
 cross join lateral (select array[raw[1]||'-'||raw[2]] m) q
$$;
-- Internal transactional ingestion; not executable by application roles.
create function tmh_test_center_plan.ingest(p_date date,p_name text,p_sha text,p_size integer,p_rows jsonb,p_actor uuid)
returns jsonb language plpgsql set search_path='' as $$
declare
 v_import bigint; v_existing bigint; v_latest date; r jsonb; t text; v_code text; v_label integer;
 v_loco bigint; v_loc integer; v_center integer; v_case bigint; v_case_status text; v_case_event text;
 v_old tmh_test_center_plan.observations%rowtype;
 v_series text; v_number integer; v_location text; v_depot text; v_repair text; v_event text; v_exit text; v_km integer;
 v_labels integer[]; v_eligible text[]; v_codes text[]; v_review boolean;
 v_seen bigint[]:=array[]::bigint[]; v_count integer:=0; v_raw integer:=0; v_eligible_count integer:=0; v_unmapped integer:=0;
 v_new integer:=0; v_changed integer:=0; v_same integer:=0; v_missing integer:=0; v_assign integer:=0; v_delta integer; v_unknown integer:=0; v_review_count integer:=0;
 v_result jsonb;
begin
 if p_date is null or p_date>current_date+1 or p_date<date '2000-01-01' then raise exception 'Недопустимая дата выгрузки'; end if;
 if p_name is null or length(p_name) not between 1 and 240 or p_sha is null or p_sha !~ '^[0-9a-f]{64}$' or p_size is null or p_size not between 1 and 10485760 then raise exception 'Некорректные данные файла'; end if;
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 10000 then raise exception 'Пустая или слишком большая выгрузка'; end if;
 perform pg_advisory_xact_lock(7246102026::bigint);
 select id into v_existing from tmh_test_center_plan.imports where source_date=p_date and sha256=p_sha;
 if found then return (select summary||jsonb_build_object('duplicate',true,'importId',id) from tmh_test_center_plan.imports where id=v_existing); end if;
 select max(source_date) into v_latest from tmh_test_center_plan.imports;
 if v_latest is not null and p_date<v_latest then raise exception 'Дата старше последней загрузки. Исторический импорт пока отключён.'; end if;
 insert into tmh_test_center_plan.imports(source_date,file_name,sha256,file_size,imported_by) values(p_date,p_name,p_sha,p_size,p_actor) returning id into v_import;
 for r in select value from jsonb_array_elements(p_rows) loop
  v_series:=upper(regexp_replace(coalesce(r->>'series',''),'[[:space:]]','','g'));
  if v_series not in ('2ЭС5К','3ЭС5К','4ЭС5К') or coalesce(r->>'number','') !~ '^[0-9]{1,6}$' then raise exception 'Некорректная серия или номер'; end if;
  v_number:=(r->>'number')::integer;
  if v_number<1 then raise exception 'Номер локомотива должен быть положительным'; end if;
  v_location:=upper(regexp_replace(trim(coalesce(r->>'location','')),'[[:space:]]+',' ','g'));
  v_depot:=trim(coalesce(r->>'depot','')); v_repair:=trim(coalesce(r->>'repair',''));
  v_event:=trim(coalesce(r->>'event','')); v_exit:=trim(coalesce(r->>'exit',''));
  if length(v_location) not between 1 and 200 or length(v_depot)>200 or length(v_repair) not between 1 and 100 or length(v_event)>80 or length(v_exit)>80 then raise exception 'Некорректная дислокация, состояние или дата'; end if;
  v_km:=null;
  if coalesce(r->>'mileage','')<>'' then
   if r->>'mileage' !~ '^[0-9]{1,9}$' then raise exception 'Некорректный пробег'; end if;
   v_km:=(r->>'mileage')::integer;
  end if;
  if jsonb_typeof(r->'tasks') is distinct from 'array' or jsonb_array_length(r->'tasks')>100 then raise exception 'Некорректные назначения'; end if;
  insert into tmh_test_center_plan.locomotives(series,number) values(v_series,v_number) on conflict do nothing;
  select id into strict v_loco from tmh_test_center_plan.locomotives where series=v_series and number=v_number;
  if v_loco=any(v_seen) then raise exception 'Дубликат локомотива % № %',v_series,v_number; end if;
  v_seen:=array_append(v_seen,v_loco); v_count:=v_count+1;
  insert into tmh_test_center_plan.locations(name) values(v_location) on conflict do nothing;
  select id,center_id into strict v_loc,v_center from tmh_test_center_plan.locations where name=v_location;
  if v_center is null then v_unmapped:=v_unmapped+1; end if;
  v_labels:=array[]::integer[]; v_codes:=array[]::text[];
  for t in select distinct trim(value) from jsonb_array_elements_text(r->'tasks') order by 1 loop
   if length(t) not between 1 and 1000 then raise exception 'Некорректное название осмотра'; end if;
   v_code:=tmh_test_center_plan.classify(t);
   insert into tmh_test_center_plan.labels(title,code) values(t,v_code) on conflict(title) do nothing;
   select id into strict v_label from tmh_test_center_plan.labels where title=t;
   v_labels:=array_append(v_labels,v_label); v_raw:=v_raw+1;
   if v_code is null then v_unknown:=v_unknown+1; else v_codes:=array_append(v_codes,v_code); end if;
  end loop;
  select coalesce(array_agg(code order by code),array[]::text[]) into v_eligible
  from tmh_test_center_plan.rules where code=any(v_codes) and repairs && tmh_test_center_plan.repair_codes(v_repair);
  v_eligible_count:=v_eligible_count+cardinality(v_eligible);
  select * into v_old from tmh_test_center_plan.observations where locomotive_id=v_loco and to_import is null;
  select id,status,event_text into v_case,v_case_status,v_case_event from tmh_test_center_plan.repair_cases where locomotive_id=v_loco and status<>'closed';
  v_review:=false;
  if v_case is null then
   insert into tmh_test_center_plan.repair_cases(locomotive_id,event_text,first_import,last_import) values(v_loco,v_event,v_import,v_import) returning id into v_case;
  elsif v_case_event<>'' and v_event<>'' and v_case_event<>v_event and v_old.id is not null and (not v_old.present or v_old.exit_text<>'') then
   -- A different ASUT event following a gap/recorded exit is a separate candidate case.
   update tmh_test_center_plan.repair_cases set status='closed' where id=v_case;
   insert into tmh_test_center_plan.repair_cases(locomotive_id,event_text,first_import,last_import,status) values(v_loco,v_event,v_import,v_import,'review') returning id into v_case;
   v_review:=true;
  else
   v_review:=v_case_status='review' or (v_case_event<>'' and v_event<>'' and v_case_event<>v_event)
    or (v_old.id is not null and not v_old.present and (v_case_event='' or v_event=''))
    or (v_old.id is not null and tmh_test_center_plan.repair_codes(v_old.repair) is distinct from tmh_test_center_plan.repair_codes(v_repair));
   update tmh_test_center_plan.repair_cases set last_import=v_import, status=case when v_review then 'review' else 'active' end,
    event_text=case when event_text='' then v_event else event_text end where id=v_case;
  end if;
  if v_exit<>'' then v_review:=true; update tmh_test_center_plan.repair_cases set status='review' where id=v_case; end if;
  if v_review then v_review_count:=v_review_count+1; end if;
  if v_old.id is null or (v_old.case_id,v_old.present,v_old.location_id,v_old.center_id,v_old.depot,v_old.repair,v_old.event_text,v_old.exit_text,v_old.mileage,v_old.source_labels,v_old.eligible_codes,v_old.needs_review)
   is distinct from (v_case,true,v_loc,v_center,v_depot,v_repair,v_event,v_exit,v_km,v_labels,v_eligible,v_review) then
   if v_old.id is null then v_new:=v_new+1; else v_changed:=v_changed+1; update tmh_test_center_plan.observations set to_import=v_import where id=v_old.id; end if;
   insert into tmh_test_center_plan.observations(locomotive_id,case_id,from_import,present,location_id,center_id,depot,repair,event_text,exit_text,mileage,source_labels,eligible_codes,needs_review)
   values(v_loco,v_case,v_import,true,v_loc,v_center,v_depot,v_repair,v_event,v_exit,v_km,v_labels,v_eligible,v_review);
  else v_same:=v_same+1;
  end if;
  -- Preserve existing assignments; an ambiguous repair transition is not a new obligation.
  if not v_review then
   insert into tmh_test_center_plan.assignments(case_id,code,first_import) select v_case,code,v_import from unnest(v_eligible) code on conflict do nothing;
   get diagnostics v_delta=row_count;v_assign:=v_assign+v_delta;
  end if;
 end loop;
 -- Absence is an observation, NOT a completed departure or cancelled assignment.
 for v_old in select * from tmh_test_center_plan.observations where to_import is null and present and not(locomotive_id=any(v_seen)) loop
  update tmh_test_center_plan.observations set to_import=v_import where id=v_old.id;
  insert into tmh_test_center_plan.observations(locomotive_id,case_id,from_import,present,location_id,center_id,depot,repair,event_text,exit_text,mileage,source_labels,eligible_codes,needs_review)
  values(v_old.locomotive_id,v_old.case_id,v_import,false,v_old.location_id,v_old.center_id,v_old.depot,v_old.repair,v_old.event_text,v_old.exit_text,v_old.mileage,v_old.source_labels,v_old.eligible_codes,true);
  v_missing:=v_missing+1;
 end loop;
 v_result:=jsonb_build_object('importId',v_import,'duplicate',false,'locomotives',v_count,'sourceTasks',v_raw,'eligible',v_eligible_count,'unmappedLocomotives',v_unmapped,'unknownTasks',v_unknown,'newLocomotives',v_new,'changed',v_changed,'unchanged',v_same,'missing',v_missing,'newAssignments',v_assign,'review',v_review_count);
 update tmh_test_center_plan.imports set summary=v_result where id=v_import;
 return v_result;
end$$;
create function tmh_test_center_plan.commit_import(p_date date,p_name text,p_sha text,p_size integer,p_rows jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not tmh_test_center_plan.is_developer() then raise exception 'Доступ запрещён'; end if;
 if not exists(select 1 from storage.objects where bucket_id='tmh-test-center-plan-imports' and name=p_sha and (metadata->>'size')::bigint=p_size) then raise exception 'Исходный файл не сохранён в архиве'; end if;
 return tmh_test_center_plan.ingest(p_date,p_name,p_sha,p_size,p_rows,auth.uid());
end$$;
create function tmh_test_center_plan.get_dashboard(p_import bigint default null,p_before bigint default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_id bigint; v_result jsonb;
begin
 if not tmh_test_center_plan.is_developer() then raise exception 'Доступ запрещён'; end if;
 select coalesce(p_import,max(id)) into v_id from tmh_test_center_plan.imports;
 if p_import is not null and not exists(select 1 from tmh_test_center_plan.imports where id=p_import) then raise exception 'Загрузка не найдена'; end if;
 select jsonb_build_object(
 'selectedImport',v_id,'latestImport',(select max(id) from tmh_test_center_plan.imports),
 'rules',(select coalesce(jsonb_agg(to_jsonb(r) order by code),'[]') from tmh_test_center_plan.rules r),
 'centers',(select coalesce(jsonb_agg(to_jsonb(c) order by name),'[]') from tmh_test_center_plan.centers c),
 'locations',(select coalesce(jsonb_agg(to_jsonb(l) order by name),'[]') from tmh_test_center_plan.locations l),
 'imports',(select coalesce(jsonb_agg(to_jsonb(i) order by id desc),'[]') from (select id,source_date,file_name,sha256,file_size,imported_at,summary from tmh_test_center_plan.imports where p_before is null or id<p_before order by id desc limit 30) i),
 'rows',(select coalesce(jsonb_agg(jsonb_build_object('series',l.series,'number',l.number,'location',p.name,'center',c.name,'depot',o.depot,'repair',o.repair,'event',o.event_text,'exit',o.exit_text,'mileage',o.mileage,'present',o.present,'needsReview',o.needs_review,'caseId',o.case_id,'eligible',o.eligible_codes,'tasks',(select coalesce(jsonb_agg(t.title order by t.title),'[]') from tmh_test_center_plan.labels t where t.id=any(o.source_labels))) order by l.series,l.number),'[]')
 from tmh_test_center_plan.observations o join tmh_test_center_plan.locomotives l on l.id=o.locomotive_id join tmh_test_center_plan.locations p on p.id=o.location_id left join tmh_test_center_plan.centers c on c.id=o.center_id
 where o.from_import<=v_id and (o.to_import is null or o.to_import>v_id))
 ) into v_result;
 return v_result;
end$$;
-- Public wrappers are invoker functions; privileged implementations are isolated.
create function public.tmh_test_center_plan_import(p_date date,p_name text,p_sha text,p_size integer,p_rows jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select tmh_test_center_plan.commit_import(p_date,p_name,p_sha,p_size,p_rows)
$$;
create function public.tmh_test_center_plan_dashboard(p_import bigint default null,p_before bigint default null)
returns jsonb language sql stable security invoker set search_path='' as $$
 select tmh_test_center_plan.get_dashboard(p_import,p_before)
$$;
revoke all on all functions in schema tmh_test_center_plan from public,anon,authenticated;
grant execute on function tmh_test_center_plan.is_developer(),tmh_test_center_plan.commit_import(date,text,text,integer,jsonb),tmh_test_center_plan.get_dashboard(bigint,bigint) to authenticated;
revoke all on function public.tmh_test_center_plan_import(date,text,text,integer,jsonb),public.tmh_test_center_plan_dashboard(bigint,bigint) from public,anon,authenticated;
grant execute on function public.tmh_test_center_plan_import(date,text,text,integer,jsonb),public.tmh_test_center_plan_dashboard(bigint,bigint) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit) values('tmh-test-center-plan-imports','tmh-test-center-plan-imports',false,10485760);
create policy tmh_test_plan_archive_read on storage.objects for select to authenticated using (bucket_id='tmh-test-center-plan-imports' and (select tmh_test_center_plan.is_developer()));
create policy tmh_test_plan_archive_insert on storage.objects for insert to authenticated with check (bucket_id='tmh-test-center-plan-imports' and name ~ '^[0-9a-f]{64}$' and (select tmh_test_center_plan.is_developer()));