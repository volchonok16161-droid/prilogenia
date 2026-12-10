
create function tmh_test_mileage_internal.read_history(p_series text,p_number text)
returns table(mileage integer,previous_minimum integer,recorded_at timestamptz,reason text,checklist_type text,inspection_place text)
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
 if uid is null or not exists(select 1 from public.profiles p where p.id=uid and p.role='developer')
    or coalesce(auth.jwt()->>'session_id','') !~ '^[0-9a-fA-F-]{36}$' then
   raise exception 'Developer access required' using errcode='42501';
 end if;
 if not public.is_auth_session_active_for_user((auth.jwt()->>'session_id')::uuid,uid) then
   raise exception 'Active session required' using errcode='42501';
 end if;
 if p_series not in ('2ЭС5К','3ЭС5К','4ЭС5К') or p_number !~ '^[1-9][0-9]{0,5}$' then return; end if;
 return query select h.mileage,h.previous_minimum,h.recorded_at,h.reason,c.equipment_type,
   c.payload->'state'->'general'->>'place'
 from tmh_test_mileage_internal.history h left join public.checklists c on c.id=h.checklist_id
 where h.series=p_series and h.locomotive_number=p_number order by h.event_id desc limit 200;
end;
$$;
revoke all on function tmh_test_mileage_internal.read_history(text,text) from public,anon,authenticated;
grant execute on function tmh_test_mileage_internal.read_history(text,text) to authenticated;
create function public.tmh_test_mileage_history(p_series text,p_number text)
returns table(mileage integer,previous_minimum integer,recorded_at timestamptz,reason text,checklist_type text,inspection_place text)
language sql stable security invoker set search_path='' as $$
 select * from tmh_test_mileage_internal.read_history(p_series,p_number);
$$;
revoke all on function public.tmh_test_mileage_history(text,text) from public,anon,authenticated;
grant execute on function public.tmh_test_mileage_history(text,text) to authenticated;
