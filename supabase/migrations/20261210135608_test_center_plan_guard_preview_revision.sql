CREATE OR REPLACE FUNCTION tmh_test_center_plan.ingest(p_date date, p_name text, p_sha text, p_size integer, p_rows jsonb, p_actor uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
  elsif v_case_event<>'' and v_event<>'' and v_case_event<>v_event and v_old.id is not null and v_old.exit_text<>'' then
   -- Only a recorded exit plus a different ASUT event permits a separate candidate case.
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
end$function$;
CREATE OR REPLACE FUNCTION tmh_test_center_plan.get_dashboard(p_import bigint DEFAULT NULL::bigint, p_before bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 where o.from_import<=v_id and (o.to_import is null or o.to_import>v_id) and (o.present or o.from_import=v_id))
 ) into v_result;
 return v_result;
end$function$;

-- Require the preview revision to still be current under the same advisory lock.
create function tmh_test_center_plan.commit_checked(p_date date,p_name text,p_sha text,p_size integer,p_rows jsonb,p_expected bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not tmh_test_center_plan.is_developer() then raise exception 'Доступ запрещён'; end if;
 perform pg_advisory_xact_lock(7246102026::bigint);
 if (select max(id) from tmh_test_center_plan.imports) is distinct from p_expected then
  raise exception 'План изменился после проверки. Выполните сравнение повторно.';
 end if;
 return tmh_test_center_plan.commit_import(p_date,p_name,p_sha,p_size,p_rows);
end$$;
create function public.tmh_test_center_plan_import(p_date date,p_name text,p_sha text,p_size integer,p_rows jsonb,p_expected bigint)
returns jsonb language sql security invoker set search_path='' as $$
 select tmh_test_center_plan.commit_checked(p_date,p_name,p_sha,p_size,p_rows,p_expected)
$$;
revoke all on function tmh_test_center_plan.commit_checked(date,text,text,integer,jsonb,bigint),public.tmh_test_center_plan_import(date,text,text,integer,jsonb,bigint) from public,anon,authenticated;
grant execute on function tmh_test_center_plan.commit_checked(date,text,text,integer,jsonb,bigint),public.tmh_test_center_plan_import(date,text,text,integer,jsonb,bigint) to authenticated;
revoke execute on function public.tmh_test_center_plan_import(date,text,text,integer,jsonb),tmh_test_center_plan.commit_import(date,text,text,integer,jsonb) from authenticated;
