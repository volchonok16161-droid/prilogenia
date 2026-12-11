
-- UUID membership is independent of the mutable display name and login.
create table tmh_test_center_plan.center_accounts (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 center_id integer not null references tmh_test_center_plan.centers(id),
 linked_at timestamptz not null default now()
);
create table tmh_test_center_plan.employee_plan_rollout (
 center_id integer primary key references tmh_test_center_plan.centers(id),
 enabled_at timestamptz not null default now()
);
alter table tmh_test_center_plan.center_accounts enable row level security;
alter table tmh_test_center_plan.employee_plan_rollout enable row level security;
revoke all on tmh_test_center_plan.center_accounts,tmh_test_center_plan.employee_plan_rollout from public,anon,authenticated;
do $$
begin
 if exists(select 1 from tmh_test_center_plan.centers c left join public.profiles p on p.display_name=c.name and p.role in ('employee','assistant') group by c.id having count(p.id)<>1) then
  raise exception 'Неоднозначное соответствие аккаунтов и ГЦ';
 end if;
 insert into tmh_test_center_plan.center_accounts(user_id,center_id)
 select p.id,c.id from tmh_test_center_plan.centers c join public.profiles p on p.display_name=c.name and p.role in ('employee','assistant');
 insert into tmh_test_center_plan.employee_plan_rollout(center_id)
 select id from tmh_test_center_plan.centers where name in ('Карасук','Тимашевск');
end$$;
-- Internal reader has no API grant; the only employee API uses auth.uid().
create function tmh_test_center_plan.read_member_plan(p_user uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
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
 'tasks',(select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'code',a.code,'title',r.title,'mode',r.mode,'linked',a.checklist_id is not null) order by r.title),'[]'::jsonb)
  from tmh_test_center_plan.assignments a join tmh_test_center_plan.rules r on r.code=a.code where a.case_id=o.case_id and a.code=any(o.eligible_codes))
 ) order by l.series,l.number),'[]'::jsonb) into v_rows
 from tmh_test_center_plan.observations o join tmh_test_center_plan.locomotives l on l.id=o.locomotive_id
 join tmh_test_center_plan.locations p on p.id=o.location_id join tmh_test_center_plan.repair_cases rc on rc.id=o.case_id
 where o.to_import is null and p.center_id=v_center and rc.status<>'closed'
 and (o.present or o.needs_review);
 return jsonb_build_object('linked',true,'enabled',true,'center',v_name,'sourceDate',v_date,'latestImport',v_latest,'rows',v_rows);
end$$;
revoke all on function tmh_test_center_plan.read_member_plan(uuid) from public,anon,authenticated;
create function tmh_test_center_plan.my_plan()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_user uuid:=auth.uid();v_session uuid;
begin
 if v_user is null or not exists(select 1 from public.profiles p where p.id=v_user and p.role in ('employee','assistant')) then raise exception 'Доступ запрещён';end if;
 begin v_session:=nullif(auth.jwt()->>'session_id','')::uuid;exception when invalid_text_representation then raise exception 'Недействительная сессия';end;
 if v_session is null or public.is_auth_session_active_for_user(v_session,v_user) is distinct from true then raise exception 'Недействительная сессия';end if;
 return tmh_test_center_plan.read_member_plan(v_user);
end$$;
create function public.tmh_test_center_plan_my_plan()
returns jsonb language sql stable security invoker set search_path='' as $$select tmh_test_center_plan.my_plan()$$;
revoke all on function tmh_test_center_plan.my_plan(),public.tmh_test_center_plan_my_plan() from public,anon,authenticated;
grant execute on function tmh_test_center_plan.my_plan(),public.tmh_test_center_plan_my_plan() to authenticated;
-- Developer-only overview, no login/password or auth identifiers returned to browser.
create function tmh_test_center_plan.membership_overview()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not tmh_test_center_plan.is_developer() then raise exception 'Доступ запрещён';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('center',c.name,'enabled',r.center_id is not null,
 'accounts',(select coalesce(jsonb_agg(p.display_name order by p.display_name),'[]'::jsonb) from tmh_test_center_plan.center_accounts m join public.profiles p on p.id=m.user_id and p.role in ('employee','assistant') where m.center_id=c.id)) order by c.name),'[]'::jsonb)
 from tmh_test_center_plan.centers c left join tmh_test_center_plan.employee_plan_rollout r on r.center_id=c.id);
end$$;
create function public.tmh_test_center_plan_membership_overview()
returns jsonb language sql stable security invoker set search_path='' as $$select tmh_test_center_plan.membership_overview()$$;
revoke all on function tmh_test_center_plan.membership_overview(),public.tmh_test_center_plan_membership_overview() from public,anon,authenticated;
grant execute on function tmh_test_center_plan.membership_overview(),public.tmh_test_center_plan_membership_overview() to authenticated;
