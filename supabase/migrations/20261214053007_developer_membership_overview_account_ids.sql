CREATE OR REPLACE FUNCTION tmh_test_center_plan.membership_overview()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not tmh_test_center_plan.is_developer() then raise exception 'Доступ запрещён'; end if;
 return (
  select coalesce(jsonb_agg(
   jsonb_build_object(
    'centerId',c.id,
    'center',c.name,
    'enabled',r.center_id is not null,
    'accounts',(
     select coalesce(jsonb_agg(
      jsonb_build_object('userId',m.user_id,'displayName',p.display_name,'role',p.role)
      order by p.display_name,m.user_id
     ),'[]'::jsonb)
     from tmh_test_center_plan.center_accounts m
     join public.profiles p on p.id=m.user_id and p.role in ('employee','assistant')
     where m.center_id=c.id
    )
   ) order by c.name
  ),'[]'::jsonb)
  from tmh_test_center_plan.centers c
  left join tmh_test_center_plan.employee_plan_rollout r on r.center_id=c.id
 );
end
$function$;