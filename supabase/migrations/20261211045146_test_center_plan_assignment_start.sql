
create table tmh_test_center_plan.assignment_starts (
 assignment_id bigint primary key references tmh_test_center_plan.assignments(id),
 owner_id uuid not null,
 checklist_uuid uuid not null unique,
 device_uuid uuid not null,
 series text not null, loco_number integer not null, location text not null, depot text not null, repair text not null, mode text not null,
 started_at timestamptz not null default now()
);
alter table tmh_test_center_plan.assignment_starts enable row level security;
revoke all on tmh_test_center_plan.assignment_starts from public,anon,authenticated;
create function tmh_test_center_plan.snapshot_matches(p_start tmh_test_center_plan.assignment_starts,p_owner uuid,p_mode text,p_payload jsonb)
returns boolean language sql stable set search_path='' as $$
 select coalesce(p_start.owner_id=p_owner and p_start.mode=p_mode
 and p_payload->>'mode'=p_start.mode
 and p_payload->'state'->'__tmhPlanAssignment'->>'id'=p_start.assignment_id::text
 and p_payload->'state'->'__tmhPlanAssignment'->>'repair'=p_start.repair
 and upper(trim(p_payload->'state'->'general'->>'type'))=p_start.series
 and ltrim(trim(p_payload->'state'->'general'->>'number'),'0')=p_start.loco_number::text
 and upper(trim(regexp_replace(p_payload->'state'->'general'->>'place','[[:space:]]+',' ','g')))=p_start.location,false)
$$;
revoke all on function tmh_test_center_plan.snapshot_matches(tmh_test_center_plan.assignment_starts,uuid,text,jsonb) from public,anon,authenticated;
create function tmh_test_center_plan.link_assignment_snapshot()
returns trigger language plpgsql security definer set search_path='' as $$
declare s tmh_test_center_plan.assignment_starts%rowtype;
begin
 select * into s from tmh_test_center_plan.assignment_starts where checklist_uuid=new.id;
 if found and tmh_test_center_plan.snapshot_matches(s,new.owner_id,new.equipment_type,new.payload) then
  update tmh_test_center_plan.assignments set checklist_id=new.id where id=s.assignment_id and (checklist_id is null or checklist_id=new.id);
 end if;
 return new;
end$$;
revoke all on function tmh_test_center_plan.link_assignment_snapshot() from public,anon,authenticated;
create trigger tmh_test_link_assignment_snapshot after insert or update of payload on public.checklists
for each row execute function tmh_test_center_plan.link_assignment_snapshot();
create function tmh_test_center_plan.start_assignment(p_assignment bigint,p_device uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();s uuid;v record;st tmh_test_center_plan.assignment_starts%rowtype;v_exists boolean;
begin
 if u is null or p_device is null or not exists(select 1 from public.profiles p where p.id=u and p.role in ('employee','assistant')) then raise exception 'Доступ запрещён';end if;
 begin s:=nullif(auth.jwt()->>'session_id','')::uuid;exception when invalid_text_representation then raise exception 'Недействительная сессия';end;
 if s is null or public.is_auth_session_active_for_user(s,u) is distinct from true then raise exception 'Недействительная сессия';end if;
 perform pg_advisory_xact_lock(7246102026::bigint);
 select a.id,a.checklist_id,l.series,l.number,p.name location,o.depot,o.repair,r.mode into v
 from tmh_test_center_plan.assignments a join tmh_test_center_plan.repair_cases rc on rc.id=a.case_id and rc.status='active'
 join tmh_test_center_plan.observations o on o.case_id=a.case_id and o.to_import is null and o.present and not o.needs_review and a.code=any(o.eligible_codes)
 join tmh_test_center_plan.locomotives l on l.id=o.locomotive_id join tmh_test_center_plan.locations p on p.id=o.location_id
 join tmh_test_center_plan.center_accounts m on m.center_id=p.center_id and m.user_id=u
 join tmh_test_center_plan.employee_plan_rollout roll on roll.center_id=m.center_id
 join tmh_test_center_plan.rules r on r.code=a.code and r.mode is not null where a.id=p_assignment;
 if not found then raise exception 'Назначение недоступно или требует проверки. Обновите план.';end if;
 select * into st from tmh_test_center_plan.assignment_starts where assignment_id=p_assignment;
 if not found then
  if v.checklist_id is not null then raise exception 'Чек-лист уже связан. Требуется проверка разработчиком.';end if;
  insert into tmh_test_center_plan.assignment_starts(assignment_id,owner_id,checklist_uuid,device_uuid,series,loco_number,location,depot,repair,mode)
  values(p_assignment,u,gen_random_uuid(),p_device,v.series,v.number,v.location,coalesce(v.depot,''),v.repair,v.mode) returning * into st;
 end if;
 if st.owner_id<>u or st.device_uuid<>p_device then raise exception 'Осмотр уже начат на другом устройстве или аккаунте. Продолжите там; не создавайте дубликат.';end if;
 if (st.series,st.loco_number,st.location,st.repair,st.mode) is distinct from (v.series,v.number,v.location,v.repair,v.mode) then raise exception 'Данные ремонта изменились. Требуется проверка разработчиком.';end if;
 select exists(select 1 from public.checklists c where c.id=st.checklist_uuid) into v_exists;
 return jsonb_build_object('assignmentId',st.assignment_id,'checklistId',st.checklist_uuid,'series',st.series,'number',st.loco_number,'location',st.location,'depot',st.depot,'repair',st.repair,'mode',st.mode,'cloudExists',v_exists);
end$$;
create function public.tmh_test_center_plan_start_assignment(p_assignment bigint,p_device uuid)
returns jsonb language sql security invoker set search_path='' as $$select tmh_test_center_plan.start_assignment(p_assignment,p_device)$$;
revoke all on function tmh_test_center_plan.start_assignment(bigint,uuid),public.tmh_test_center_plan_start_assignment(bigint,uuid) from public,anon,authenticated;
grant execute on function tmh_test_center_plan.start_assignment(bigint,uuid),public.tmh_test_center_plan_start_assignment(bigint,uuid) to authenticated;
create function tmh_test_center_plan.assignment_execution(p_assignment bigint,p_user uuid,p_location text,p_repair text)
returns jsonb language plpgsql stable set search_path='' as $$
declare s tmh_test_center_plan.assignment_starts%rowtype;c public.checklists%rowtype;st jsonb;mark jsonb;pct integer:=0;completed boolean:=false;excel boolean:=false;
begin
 select * into s from tmh_test_center_plan.assignment_starts where assignment_id=p_assignment;
 if not found then return jsonb_build_object('status','todo','percent',0);end if;
 if s.owner_id<>p_user or s.location<>p_location or s.repair<>p_repair then return jsonb_build_object('status','review');end if;
 select * into c from public.checklists where id=s.checklist_uuid;
 if not found then return jsonb_build_object('status','started','percent',0,'checklistId',s.checklist_uuid);end if;
 if not tmh_test_center_plan.snapshot_matches(s,c.owner_id,c.equipment_type,c.payload) then return jsonb_build_object('status','review','checklistId',s.checklist_uuid);end if;
 st:=c.payload->'state';mark:=st->'__tmhMileageV1';
 if mark->>'percent' ~ '^[0-9]{1,3}$' then pct:=least(100,(mark->>'percent')::int);end if;
 completed:=coalesce(mark->>'complete'='true' and mark->>'percent'='100' and mark->>'systemActValid'='true'
 and mark->>'totalFields' ~ '^[1-9][0-9]{0,6}$' and mark->>'filledTotal'=mark->>'totalFields'
 and st->'__tmhWorkflow'->'act'->>'preparedAt' is not null
 and st->'__tmhWorkflow'->'systemAct'->>'status' in ('none','nevs','both')
 and exists(select 1 from jsonb_array_elements(case when jsonb_typeof(c.payload->'photoManifest')='array' then c.payload->'photoManifest' else '[]'::jsonb end) f where f->>'itemId'='__tmh_locomotive_act' and f->>'field'='act_photo'),false);
 excel:=coalesce(st->'__tmhWorkflow'->'excel'->>'requestedAt' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T' and st->'__tmhWorkflow'->'excel'->>'completionPercent'='100',false);
 return jsonb_build_object('status',case when completed and excel then 'done' when pct>=100 or completed then 'paperwork' else 'working' end,'percent',pct,'checklistId',c.id,'updatedAt',c.updated_at);
end$$;
revoke all on function tmh_test_center_plan.assignment_execution(bigint,uuid,text,text) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION tmh_test_center_plan.read_member_plan(p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare v_center integer;v_name text;v_latest bigint;v_date date;v_rows jsonb;
begin
 select m.center_id,c.name into v_center,v_name from tmh_test_center_plan.center_accounts m
 join tmh_test_center_plan.centers c on c.id=m.center_id
 join public.profiles p on p.id=m.user_id and p.role in ('employee','assistant')
 where m.user_id=p_user;
 if v_center is null then return jsonb_build_object('linked',false,'enabled',false,'rows','[]'::jsonb);end if;
 if not exists(select 1 from tmh_test_center_plan.employee_plan_rollout r where r.center_id=v_center) then
  return jsonb_build_object('linked',true,'enabled',false,'center',v_name,'rows','[]'::jsonb);
 end if;
 select id,source_date into v_latest,v_date from tmh_test_center_plan.imports order by id desc limit 1;
 select coalesce(jsonb_agg(jsonb_build_object(
 'series',l.series,'number',l.number,'location',p.name,'repair',o.repair,'depot',o.depot,'mileage',o.mileage,
 'caseId',o.case_id,'present',o.present,'needsReview',o.needs_review or rc.status<>'active',
 'tasks',(select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'code',a.code,'title',r.title,'mode',r.mode,'linked',a.checklist_id is not null,'execution',tmh_test_center_plan.assignment_execution(a.id,p_user,p.name,o.repair)) order by r.title),'[]'::jsonb)
  from tmh_test_center_plan.assignments a join tmh_test_center_plan.rules r on r.code=a.code where a.case_id=o.case_id and a.code=any(o.eligible_codes))
 ) order by l.series,l.number),'[]'::jsonb) into v_rows
 from tmh_test_center_plan.observations o join tmh_test_center_plan.locomotives l on l.id=o.locomotive_id
 join tmh_test_center_plan.locations p on p.id=o.location_id join tmh_test_center_plan.repair_cases rc on rc.id=o.case_id
 where o.to_import is null and p.center_id=v_center and rc.status<>'closed'
 and (o.present or o.needs_review);
 return jsonb_build_object('linked',true,'enabled',true,'center',v_name,'sourceDate',v_date,'latestImport',v_latest,'rows',v_rows);
end$function$;
