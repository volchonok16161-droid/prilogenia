CREATE OR REPLACE FUNCTION tmh_test_center_plan.read_member_plan(p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SECURITY INVOKER
 SET search_path TO ''
AS $function$
declare v_center integer;v_name text;v_latest bigint;v_date date;v_rows jsonb;v_locations jsonb;
begin
 select m.center_id,c.name into v_center,v_name
 from tmh_test_center_plan.center_accounts m
 join tmh_test_center_plan.centers c on c.id=m.center_id
 join public.profiles p on p.id=m.user_id and p.role in ('employee','assistant')
 where m.user_id=p_user;
 if v_center is null then
  return jsonb_build_object('linked',false,'enabled',false,'rows','[]'::jsonb,'locations','[]'::jsonb);
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'name',l.name) order by l.name),'[]'::jsonb)
 into v_locations
 from tmh_test_center_plan.locations l
 where l.center_id=v_center;
 if not exists(select 1 from tmh_test_center_plan.employee_plan_rollout r where r.center_id=v_center) then
  return jsonb_build_object('linked',true,'enabled',false,'center',v_name,'rows','[]'::jsonb,'locations',v_locations);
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
 return jsonb_build_object('linked',true,'enabled',true,'center',v_name,'sourceDate',v_date,'latestImport',v_latest,'rows',v_rows,'locations',v_locations);
end
$function$;
