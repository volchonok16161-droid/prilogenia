
-- Separate mapping history; never rewrite observations from past imports.
create table tmh_test_center_plan.location_mapping_history (
 id bigint generated always as identity primary key,
 location_id integer not null references tmh_test_center_plan.locations(id),
 old_center_id integer references tmh_test_center_plan.centers(id),
 new_center_id integer references tmh_test_center_plan.centers(id),
 changed_at timestamptz not null default now(), changed_by uuid,
 reason text not null
);
alter table tmh_test_center_plan.location_mapping_history enable row level security;
revoke all on tmh_test_center_plan.location_mapping_history from public,anon,authenticated;
insert into tmh_test_center_plan.centers(name)
select distinct display_name from public.profiles where role in ('employee','assistant') and display_name in ('Абакан','Боготол','Дальневосточное','Кандалакша','Канск-Иланск','Карасук','Карымская','Лянгасово','Магдагачи','Могоча','Петров-Вал','Сальск','Тайшет','Тимашевск','Чита')
on conflict(name) do nothing;
insert into tmh_test_center_plan.locations(name) values ('СЛД-32 ДАЛЬНЕВОСТОЧНОЕ'),('СЛД-21 МАГДАГАЧИ'),('СЛД-17 ЧИТА'),('СЛД-9 КАНСК-ИЛАНСКИЙ'),('СЛД-11 БОГОТОЛ-СИБ'),('СЛД-9 КАРАСУК'),('СЛД-10 АБАКАН'),('СЛД-27 КАНДАЛАКША'),('СЛД-30 ЛЯНГАСОВО-ЗАП'),('СЛД-10 ТИМАШЕВСК-КАВ'),('СЛД-6 ПЕТРОВВАЛЬСКОЕ'),('СЛД-24 САЛЬСК-ГРУЗОВОЕ'),('СЛД-19 РАЗДОЛЬНОЕ'),('СЛД-38 ПРИМОРСКОЕ'),('СЛД-25 СЕВЕРОБАЙКАЛЬСК'),('СЛД-34 КРАСНОУФИМСК-УР'),('СЛД-25 АРКАИМ') on conflict(name) do nothing;
with seed(location_name,center_name) as (values ('СЛД-32 ДАЛЬНЕВОСТОЧНОЕ','Дальневосточное'),('СЛД-21 МАГДАГАЧИ','Магдагачи'),('СЛД-17 ЧИТА','Чита'),('СЛД-9 КАНСК-ИЛАНСКИЙ','Канск-Иланск'),('СЛД-11 БОГОТОЛ-СИБ','Боготол'),('СЛД-9 КАРАСУК','Карасук'),('СЛД-10 АБАКАН','Абакан'),('СЛД-27 КАНДАЛАКША','Кандалакша'),('СЛД-30 ЛЯНГАСОВО-ЗАП','Лянгасово'),('СЛД-10 ТИМАШЕВСК-КАВ','Тимашевск'),('СЛД-6 ПЕТРОВВАЛЬСКОЕ','Петров-Вал'),('СЛД-24 САЛЬСК-ГРУЗОВОЕ','Сальск')),
changed as (
 update tmh_test_center_plan.locations l set center_id=c.id
 from seed s join tmh_test_center_plan.centers c on c.name=s.center_name
 where l.name=s.location_name and l.center_id is null
 returning l.id,l.center_id
)
insert into tmh_test_center_plan.location_mapping_history(location_id,new_center_id,reason)
select id,center_id,'Первоначальное сопоставление по названию из выгрузки 02.09–08.12.2026' from changed;
create function tmh_test_center_plan.set_location_mapping(p_changes jsonb,p_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r jsonb; lid integer; cid integer; old_cid integer; n integer:=0; seen integer[]:=array[]::integer[];
begin
 if not tmh_test_center_plan.is_developer() then raise exception 'Доступ запрещён'; end if;
 if jsonb_typeof(p_changes) is distinct from 'array' or jsonb_array_length(p_changes) not between 1 and 1000 then raise exception 'Некорректный список мест';end if;
 perform pg_advisory_xact_lock(7246102026::bigint);
 if (select coalesce(max(id),0) from tmh_test_center_plan.location_mapping_history) is distinct from p_revision then raise exception 'Настройки изменились. Обновите список.';end if;
 for r in select value from jsonb_array_elements(p_changes) loop
  if coalesce(r->>'locationId','') !~ '^[0-9]{1,9}$' or (r->>'centerId' is not null and r->>'centerId' !~ '^[0-9]{1,9}$') then raise exception 'Некорректный идентификатор';end if;
  lid:=(r->>'locationId')::integer;cid:=(r->>'centerId')::integer;
  if lid=any(seen) then raise exception 'Повтор места дислокации';end if;seen:=array_append(seen,lid);
  select center_id into old_cid from tmh_test_center_plan.locations where id=lid for update;
  if not found then raise exception 'Место не найдено';end if;
  if cid is not null and not exists(select 1 from tmh_test_center_plan.centers where id=cid) then raise exception 'ГЦ не найден';end if;
  if old_cid is distinct from cid then
   update tmh_test_center_plan.locations set center_id=cid where id=lid;
   insert into tmh_test_center_plan.location_mapping_history(location_id,old_center_id,new_center_id,changed_by,reason) values(lid,old_cid,cid,auth.uid(),'Настройка разработчиком');
   n:=n+1;
  end if;
 end loop;
 return jsonb_build_object('changed',n,'mappingRevision',(select coalesce(max(id),0) from tmh_test_center_plan.location_mapping_history));
end$$;
create function public.tmh_test_center_plan_map_locations(p_changes jsonb,p_revision bigint)
returns jsonb language sql security invoker set search_path='' as $$
 select tmh_test_center_plan.set_location_mapping(p_changes,p_revision)
$$;
revoke all on function tmh_test_center_plan.set_location_mapping(jsonb,bigint),public.tmh_test_center_plan_map_locations(jsonb,bigint) from public,anon,authenticated;
grant execute on function tmh_test_center_plan.set_location_mapping(jsonb,bigint),public.tmh_test_center_plan_map_locations(jsonb,bigint) to authenticated;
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
 'mappingRevision', (select coalesce(max(id),0) from tmh_test_center_plan.location_mapping_history), 'historical',p_import is not null, 'selectedImport',v_id,'latestImport',(select max(id) from tmh_test_center_plan.imports),
 'rules',(select coalesce(jsonb_agg(to_jsonb(r) order by code),'[]') from tmh_test_center_plan.rules r),
 'centers',(select coalesce(jsonb_agg(to_jsonb(c) order by name),'[]') from tmh_test_center_plan.centers c),
 'locations',(select coalesce(jsonb_agg(to_jsonb(l) order by name),'[]') from tmh_test_center_plan.locations l),
 'imports',(select coalesce(jsonb_agg(to_jsonb(i) order by id desc),'[]') from (select id,source_date,file_name,sha256,file_size,imported_at,summary from tmh_test_center_plan.imports where p_before is null or id<p_before order by id desc limit 30) i),
 'rows',(select coalesce(jsonb_agg(jsonb_build_object('series',l.series,'number',l.number,'location',p.name,'center',c.name,'depot',o.depot,'repair',o.repair,'event',o.event_text,'exit',o.exit_text,'mileage',o.mileage,'present',o.present,'needsReview',o.needs_review,'caseId',o.case_id,'eligible',o.eligible_codes,'tasks',(select coalesce(jsonb_agg(t.title order by t.title),'[]') from tmh_test_center_plan.labels t where t.id=any(o.source_labels))) order by l.series,l.number),'[]')
 from tmh_test_center_plan.observations o join tmh_test_center_plan.locomotives l on l.id=o.locomotive_id join tmh_test_center_plan.locations p on p.id=o.location_id left join tmh_test_center_plan.centers c on c.id=case when p_import is null then p.center_id else o.center_id end
 where o.from_import<=v_id and (o.to_import is null or o.to_import>v_id) and (o.present or o.from_import=v_id))
 ) into v_result;
 return v_result;
end$function$;

create function tmh_test_center_plan.commit_mapped(p_date date,p_name text,p_sha text,p_size integer,p_rows jsonb,p_expected bigint,p_mapping_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not tmh_test_center_plan.is_developer() then raise exception 'Доступ запрещён';end if;
 perform pg_advisory_xact_lock(7246102026::bigint);
 if (select coalesce(max(id),0) from tmh_test_center_plan.location_mapping_history) is distinct from p_mapping_revision then raise exception 'Распределение ГЦ изменилось. Повторите проверку файла.';end if;
 return tmh_test_center_plan.commit_checked(p_date,p_name,p_sha,p_size,p_rows,p_expected);
end$$;
create function public.tmh_test_center_plan_import_mapped(p_date date,p_name text,p_sha text,p_size integer,p_rows jsonb,p_expected bigint,p_mapping_revision bigint)
returns jsonb language sql security invoker set search_path='' as $$
 select tmh_test_center_plan.commit_mapped(p_date,p_name,p_sha,p_size,p_rows,p_expected,p_mapping_revision)
$$;
revoke all on function tmh_test_center_plan.commit_mapped(date,text,text,integer,jsonb,bigint,bigint),public.tmh_test_center_plan_import_mapped(date,text,text,integer,jsonb,bigint,bigint) from public,anon,authenticated;
grant execute on function tmh_test_center_plan.commit_mapped(date,text,text,integer,jsonb,bigint,bigint),public.tmh_test_center_plan_import_mapped(date,text,text,integer,jsonb,bigint,bigint) to authenticated;
