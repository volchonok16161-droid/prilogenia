
create function tmh_test_center_plan.add_location(p_name text,p_center_id integer,p_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_name text; v_id integer;
begin
 if not tmh_test_center_plan.is_developer() then raise exception 'Доступ запрещён';end if;
 perform pg_advisory_xact_lock(7246102026::bigint);
 if (select coalesce(max(id),0) from tmh_test_center_plan.location_mapping_history) is distinct from p_revision then raise exception 'Настройки изменились. Обновите список.';end if;
 v_name:=upper(trim(regexp_replace(replace(coalesce(p_name,''),chr(160),' '),'[[:space:]]+',' ','g')));
 if length(v_name) not between 1 and 200 or v_name ~ '[[:cntrl:]]' then raise exception 'Введите название места осмотра (1–200 символов)';end if;
 if p_center_id is not null and not exists(select 1 from tmh_test_center_plan.centers where id=p_center_id) then raise exception 'ГЦ не найден';end if;
 insert into tmh_test_center_plan.locations(name,center_id) values(v_name,p_center_id) on conflict(name) do nothing returning id into v_id;
 if v_id is null then raise exception 'Это место уже есть в справочнике. Измените его привязку в списке.';end if;
 insert into tmh_test_center_plan.location_mapping_history(location_id,new_center_id,changed_by,reason)
 values(v_id,p_center_id,auth.uid(),'Место добавлено разработчиком');
 return jsonb_build_object('id',v_id,'name',v_name,'center_id',p_center_id,'mappingRevision',(select max(id) from tmh_test_center_plan.location_mapping_history));
end$$;
create function public.tmh_test_center_plan_add_location(p_name text,p_center_id integer,p_revision bigint)
returns jsonb language sql security invoker set search_path='' as $$
 select tmh_test_center_plan.add_location(p_name,p_center_id,p_revision)
$$;
revoke all on function tmh_test_center_plan.add_location(text,integer,bigint),public.tmh_test_center_plan_add_location(text,integer,bigint) from public,anon,authenticated;
grant execute on function tmh_test_center_plan.add_location(text,integer,bigint),public.tmh_test_center_plan_add_location(text,integer,bigint) to authenticated;
