
-- Separate live identity from old series/number heartbeat; existing history untouched.
create table tmh_test_center_plan.assignment_live (
 assignment_id bigint primary key references tmh_test_center_plan.assignment_starts(assignment_id),
 owner_id uuid not null, checklist_uuid uuid not null,
 percent integer not null check(percent between 0 and 100),
 active_seconds integer not null check(active_seconds between 0 and 31536000),
 updated_at timestamptz not null default now()
);
alter table tmh_test_center_plan.assignment_live enable row level security;
revoke all on tmh_test_center_plan.assignment_live from public,anon,authenticated;
create function tmh_test_center_plan.push_assignment_live(p_assignment bigint,p_checklist uuid,p_mode text,p_series text,p_number text,p_location text,p_repair text,p_percent integer,p_seconds integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();s uuid;st tmh_test_center_plan.assignment_starts%rowtype;
begin
 if u is null or not exists(select 1 from public.profiles where id=u and role in ('employee','assistant')) then raise exception 'Доступ запрещён';end if;
 begin s:=nullif(auth.jwt()->>'session_id','')::uuid;exception when invalid_text_representation then raise exception 'Недействительная сессия';end;
 if s is null or public.is_auth_session_active_for_user(s,u) is distinct from true then raise exception 'Недействительная сессия';end if;
 if p_percent is null or p_percent not between 0 and 100 or p_seconds is null or p_seconds not between 0 and 31536000 then raise exception 'Некорректный прогресс';end if;
 select a.* into st from tmh_test_center_plan.assignment_starts a
 join tmh_test_center_plan.assignments t on t.id=a.assignment_id
 join tmh_test_center_plan.repair_cases rc on rc.id=t.case_id and rc.status='active'
 join tmh_test_center_plan.observations o on o.case_id=t.case_id and o.to_import is null and o.present and not o.needs_review and t.code=any(o.eligible_codes)
 join tmh_test_center_plan.locations l on l.id=o.location_id and l.name=a.location and o.repair=a.repair
 join tmh_test_center_plan.center_accounts m on m.center_id=l.center_id and m.user_id=u
 join tmh_test_center_plan.employee_plan_rollout roll on roll.center_id=m.center_id
 where a.assignment_id=p_assignment and a.owner_id=u and a.checklist_uuid=p_checklist and a.mode=p_mode
 and a.series=upper(trim(p_series)) and a.loco_number::text=ltrim(trim(p_number),'0')
 and a.location=upper(trim(p_location)) and a.repair=p_repair;
 if not found then return false;end if;
 insert into tmh_test_center_plan.assignment_live(assignment_id,owner_id,checklist_uuid,percent,active_seconds)
 values(p_assignment,u,p_checklist,p_percent,p_seconds)
 on conflict(assignment_id) do update set percent=excluded.percent,active_seconds=greatest(assignment_live.active_seconds,excluded.active_seconds),updated_at=now();
 return true;
end$$;
create function public.tmh_test_center_plan_push_live(p_assignment bigint,p_checklist uuid,p_mode text,p_series text,p_number text,p_location text,p_repair text,p_percent integer,p_seconds integer)
returns boolean language sql security invoker set search_path='' as $$
 select tmh_test_center_plan.push_assignment_live(p_assignment,p_checklist,p_mode,p_series,p_number,p_location,p_repair,p_percent,p_seconds)
$$;
revoke all on function tmh_test_center_plan.push_assignment_live(bigint,uuid,text,text,text,text,text,integer,integer),public.tmh_test_center_plan_push_live(bigint,uuid,text,text,text,text,text,integer,integer) from public,anon,authenticated;
grant execute on function tmh_test_center_plan.push_assignment_live(bigint,uuid,text,text,text,text,text,integer,integer),public.tmh_test_center_plan_push_live(bigint,uuid,text,text,text,text,text,integer,integer) to authenticated;
CREATE OR REPLACE FUNCTION tmh_test_center_plan.saved_assignment_execution(p_assignment bigint, p_user uuid, p_location text, p_repair text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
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
 and exists(select 1 from jsonb_array_elements(case when jsonb_typeof(c.payload->'photoManifest')='array' then c.payload->'photoManifest' else '[]'::jsonb end) f where f->>'itemId'='__tmh_locomotive_act' and f->>'field'='act_photo'
 and f->>'path' like s.owner_id::text||'/'||c.id::text||'/%'
 and exists(select 1 from storage.objects so where so.bucket_id='checklist-photos' and so.name=f->>'path')),false);
 excel:=coalesce(st->'__tmhWorkflow'->'excel'->>'requestedAt' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T' and st->'__tmhWorkflow'->'excel'->>'completionPercent'='100' and st->'__tmhWorkflow'->'excel'->>'requestedAt' >= st->'__tmhWorkflow'->'act'->>'preparedAt',false);
 return jsonb_build_object('status',case when completed and excel then 'done' when pct>=100 or completed then 'paperwork' else 'working' end,'percent',pct,'checklistId',c.id,'updatedAt',c.updated_at);
end$function$;

revoke all on function tmh_test_center_plan.saved_assignment_execution(bigint,uuid,text,text) from public,anon,authenticated;
create or replace function tmh_test_center_plan.assignment_execution(p_assignment bigint,p_user uuid,p_location text,p_repair text)
returns jsonb language plpgsql stable set search_path='' as $$
declare result jsonb;st tmh_test_center_plan.assignment_starts%rowtype;lv tmh_test_center_plan.assignment_live%rowtype;c public.checklists%rowtype;w jsonb;mark jsonb;live_newer boolean;photo boolean;act_status text;
begin
 result:=tmh_test_center_plan.saved_assignment_execution(p_assignment,p_user,p_location,p_repair);
 if result->>'status' in ('todo','review') then return result;end if;
 select * into st from tmh_test_center_plan.assignment_starts where assignment_id=p_assignment;
 select * into c from public.checklists where id=st.checklist_uuid and owner_id=st.owner_id;
 if found then
  w:=c.payload->'state'->'__tmhWorkflow';mark:=c.payload->'state'->'__tmhMileageV1';
  act_status:=case when w->'systemAct'->>'locomotiveKey'=(c.payload->'state'->'general'->>'type')||'|'||(c.payload->'state'->'general'->>'number') then w->'systemAct'->>'status' end;
  photo:=exists(select 1 from jsonb_array_elements(case when jsonb_typeof(c.payload->'photoManifest')='array' then c.payload->'photoManifest' else '[]'::jsonb end) f where f->>'itemId'='__tmh_locomotive_act' and f->>'field'='act_photo' and f->>'path' like st.owner_id::text||'/'||c.id::text||'/%' and exists(select 1 from storage.objects so where so.bucket_id='checklist-photos' and so.name=f->>'path'));
  result:=result||jsonb_build_object('cloudSaved',true,'exportedAt',w->'excel'->>'requestedAt','actPreparedAt',w->'act'->>'preparedAt','actStatus',act_status,'actPhoto',photo,'actValid',mark->>'systemActValid'='true','durationSeconds',w->'timing'->'activeSeconds','totalFields',mark->'totalFields','filledTotal',mark->'filledTotal');
 else result:=result||jsonb_build_object('cloudSaved',false);end if;
 select * into lv from tmh_test_center_plan.assignment_live where assignment_id=p_assignment and owner_id=st.owner_id and checklist_uuid=st.checklist_uuid;
 if found then
  live_newer:=c.id is null or lv.updated_at>c.updated_at;
  result:=result||jsonb_build_object('liveUpdatedAt',lv.updated_at,'live',lv.updated_at>now()-interval '35 seconds','durationSeconds',lv.active_seconds);
  if live_newer then
   -- LIVE can never promote an assignment to completed without saved evidence.
   result:=result||jsonb_build_object('percent',lv.percent,'status',case when result->>'status'='done' and lv.percent=100 then 'done' when lv.percent=100 then 'paperwork' else 'working' end);
  end if;
 end if;
 return result;
end$$;
revoke all on function tmh_test_center_plan.assignment_execution(bigint,uuid,text,text) from public,anon,authenticated;
-- Saved results, including previous repairs, remain separately accessible by UUID.
create function tmh_test_center_plan.monitor_history()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare saved jsonb;legacy jsonb;truncated boolean;
begin
 if not tmh_test_center_plan.is_developer() then raise exception 'Доступ только для разработчика';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'ownerId',q.owner_id,'ownerName',q.display_name,'center',q.center,'title',q.title,
 'mode',q.equipment_type,'series',q.payload->'state'->'general'->>'type','number',q.payload->'state'->'general'->>'number','updatedAt',q.updated_at,
 'percent',case when coalesce(q.payload->'state'->'__tmhMileageV1'->>'percent',q.payload->'stats'->>'completionPercent',q.payload->'state'->'__tmhWorkflow'->'excel'->>'completionPercent') ~ '^[0-9]{1,3}$' then least(100,coalesce(q.payload->'state'->'__tmhMileageV1'->>'percent',q.payload->'stats'->>'completionPercent',q.payload->'state'->'__tmhWorkflow'->'excel'->>'completionPercent')::int) end,
 'exportedAt',coalesce(q.payload->'state'->'__tmhWorkflow'->'excel'->>'requestedAt',q.payload->'workflow'->'excel'->>'requestedAt'),
 'durationSeconds',case when coalesce(q.payload->'state'->'__tmhWorkflow'->'timing'->>'activeSeconds',q.payload->'workflow'->'timing'->>'activeSeconds') ~ '^[0-9]{1,9}$' then coalesce(q.payload->'state'->'__tmhWorkflow'->'timing'->>'activeSeconds',q.payload->'workflow'->'timing'->>'activeSeconds')::int end,
 'assignmentId',q.assignment_id) order by q.updated_at desc),'[]'::jsonb),count(*)>=1000 into saved,truncated
 from (select ch.*,p.display_name,coalesce(c.name,'Не определён') center,a.assignment_id from public.checklists ch join public.profiles p on p.id=ch.owner_id and p.role in ('employee','assistant') left join tmh_test_center_plan.center_accounts m on m.user_id=p.id left join tmh_test_center_plan.centers c on c.id=m.center_id left join tmh_test_center_plan.assignment_starts a on a.checklist_uuid=ch.id and a.owner_id=ch.owner_id order by ch.updated_at desc limit 1000) q;
 select coalesce(jsonb_agg(jsonb_build_object('ownerId',q.owner_id,'ownerName',q.display_name,'center',q.center,'mode',q.mode,'series',q.series,'number',q.loco_number,'percent',q.percent,'durationSeconds',q.active_seconds,'updatedAt',q.updated_at,'liveUpdatedAt',q.updated_at,'live',true) order by q.updated_at desc),'[]'::jsonb) into legacy
 from (select h.*,p.display_name,coalesce(c.name,'Не определён') center from public.center_checklist_progress h join public.profiles p on p.id=h.owner_id and p.role in ('employee','assistant') left join tmh_test_center_plan.center_accounts m on m.user_id=p.id left join tmh_test_center_plan.centers c on c.id=m.center_id where h.updated_at>now()-interval '35 seconds' order by h.updated_at desc limit 1500) q;
 return jsonb_build_object('records',saved,'live',legacy,'truncated',truncated,'updatedAt',now());
end$$;
create function public.tmh_test_center_plan_monitor_history()
returns jsonb language sql stable security invoker set search_path='' as $$select tmh_test_center_plan.monitor_history()$$;
revoke all on function tmh_test_center_plan.monitor_history(),public.tmh_test_center_plan_monitor_history() from public,anon,authenticated;
grant execute on function tmh_test_center_plan.monitor_history(),public.tmh_test_center_plan_monitor_history() to authenticated;
