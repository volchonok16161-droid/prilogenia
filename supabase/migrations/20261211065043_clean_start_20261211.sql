
-- One-time clean start explicitly requested 2026-12-11. Keep identities, rules and mappings.
create table tmh_test_center_plan.reset_deleted_checklists(id uuid primary key);
create table tmh_test_center_plan.reset_storage_objects(object_id uuid primary key,bucket_id text not null,name text not null);
alter table tmh_test_center_plan.reset_deleted_checklists enable row level security;
alter table tmh_test_center_plan.reset_storage_objects enable row level security;
revoke all on tmh_test_center_plan.reset_deleted_checklists,tmh_test_center_plan.reset_storage_objects from public,anon,authenticated;
create function tmh_test_center_plan.reset_file_pending(p_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from tmh_test_center_plan.reset_storage_objects where object_id=p_id)
$$;
create function tmh_test_center_plan.reset_file_removable(p_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select tmh_test_center_plan.is_developer() and exists(select 1 from tmh_test_center_plan.reset_storage_objects r
 where r.object_id=p_id and (r.bucket_id<>'tmh-test-center-plan-imports' or not exists(select 1 from tmh_test_center_plan.imports i where i.sha256=r.name)))
$$;
revoke all on function tmh_test_center_plan.reset_file_pending(uuid),tmh_test_center_plan.reset_file_removable(uuid) from public,anon,authenticated;
grant execute on function tmh_test_center_plan.reset_file_pending(uuid),tmh_test_center_plan.reset_file_removable(uuid) to authenticated;
create policy tmh_reset_old_files_developer_read on storage.objects for select to authenticated using (tmh_test_center_plan.reset_file_removable(id));
create policy tmh_reset_old_files_developer_delete on storage.objects for delete to authenticated using (tmh_test_center_plan.reset_file_removable(id));
create policy tmh_reset_hide_old_files on storage.objects as restrictive for select to authenticated using (not tmh_test_center_plan.reset_file_pending(id) or tmh_test_center_plan.is_developer());
create function tmh_test_center_plan.reset_pending_files()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not tmh_test_center_plan.is_developer() then raise exception 'Доступ запрещён';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('bucket',r.bucket_id,'name',r.name) order by r.bucket_id,r.name),'[]'::jsonb) from tmh_test_center_plan.reset_storage_objects r join storage.objects o on o.id=r.object_id where tmh_test_center_plan.reset_file_removable(r.object_id));
end$$;
create function public.tmh_test_reset_pending_files()
returns jsonb language sql stable security invoker set search_path='' as $$select tmh_test_center_plan.reset_pending_files()$$;
revoke all on function tmh_test_center_plan.reset_pending_files(),public.tmh_test_reset_pending_files() from public,anon,authenticated;
grant execute on function tmh_test_center_plan.reset_pending_files(),public.tmh_test_reset_pending_files() to authenticated;
-- Reject resurrected UUIDs, revoked sessions and older test clients. Main's
-- supported authenticated writes are otherwise unchanged.
create function tmh_test_center_plan.guard_after_reset()
returns trigger language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();s uuid;h text;
begin
 if tg_table_name='checklists' then
  if exists(select 1 from tmh_test_center_plan.reset_deleted_checklists x where x.id=new.id) then
   raise exception 'TMH_RESET_OLD_CHECKLIST: старый чек-лист удалён при очистке базы' using errcode='23514';
  end if;
 end if;
 if u is not null then
  begin s:=nullif(auth.jwt()->>'session_id','')::uuid;exception when invalid_text_representation then raise exception 'Недействительная сессия';end;
  if s is null or public.is_auth_session_active_for_user(s,u) is distinct from true then raise exception 'TMH_RESET_LOGIN_REQUIRED: войдите заново' using errcode='42501';end if;
  h:=coalesce((nullif(current_setting('request.headers',true),'')::jsonb)->>'x-client-info','');
  if position('tmh-test-mileage-v1' in h)>0 and position('tmh-reset-20261211' in h)=0 then
    raise exception 'TMH_RESET_UPDATE_REQUIRED: обновите тестовое приложение' using errcode='42501';
  end if;
 end if;
 return new;
end$$;
revoke all on function tmh_test_center_plan.guard_after_reset() from public,anon,authenticated;
create trigger tmh_reset_guard_checklists before insert or update on public.checklists for each row execute function tmh_test_center_plan.guard_after_reset();
create trigger tmh_reset_guard_legacy_live before insert or update on public.center_checklist_progress for each row execute function tmh_test_center_plan.guard_after_reset();

-- Destructive data reset was executed once on the explicitly authorized shared test database. Not replayed here.
