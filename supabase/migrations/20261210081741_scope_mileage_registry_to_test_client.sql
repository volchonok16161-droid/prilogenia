create or replace function tmh_test_mileage_internal.record_completed() returns trigger
language plpgsql security definer set search_path='' as $$
declare st jsonb; mark jsonb; g jsonb; pics jsonb; s text; n text; km text;
begin
  -- The database is shared by main and test; only the test client's standard
  -- X-Client-Info header opts into the additional registry contract.
  if position('tmh-test-mileage-v1' in coalesce((nullif(current_setting('request.headers',true),'')::jsonb)->>'x-client-info',''))=0 then return new; end if;
  st:=new.payload->'state'; mark:=st->'__tmhMileageV1';
  -- Only the new test client opts into this contract. Legacy/main writes are unchanged.
  if mark->>'version' is distinct from '1' or mark->>'source' is distinct from 'tmh-test-mileage-v1' or mark->>'complete' is distinct from 'true' then return new; end if;
  if auth.uid() is distinct from new.owner_id or auth.uid() is null or
     not exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('employee','assistant','developer','admin')) then
    raise exception 'TMH_MILEAGE_AUTH_REQUIRED' using errcode='42501';
  end if;
  if mark->>'percent' is distinct from '100' or mark->>'systemActValid' is distinct from 'true'
     or mark->>'totalFields' is null or mark->>'totalFields' !~ '^[1-9][0-9]{0,6}$'
     or mark->>'filledTotal' is distinct from mark->>'totalFields'
     or st->'__tmhWorkflow'->'act'->>'preparedAt' is null
     or coalesce(st->'__tmhWorkflow'->'systemAct'->>'status','') not in ('none','nevs','both') then
    raise exception 'TMH_MILEAGE_INCOMPLETE' using errcode='23514';
  end if;
  pics:=case when jsonb_typeof(new.payload->'photoManifest')='array' then new.payload->'photoManifest'
             when jsonb_typeof(new.payload->'photos')='array' then new.payload->'photos' else '[]'::jsonb end;
  if not exists(select 1 from jsonb_array_elements(pics) p where p->>'itemId'='__tmh_locomotive_act' and p->>'field'='act_photo') then
    raise exception 'TMH_MILEAGE_ACT_PHOTO_REQUIRED' using errcode='23514';
  end if;
  g:=st->'general';
  s:=translate(upper(regexp_replace(coalesce(g->>'type',''),'\s+','','g')),'ABCEHKMOPTXYЁ','АВСЕНКМОРТХУЕ');
  n:=regexp_replace(coalesce(g->>'number',''),'\s+','','g');
  km:=g->>'mileage';
  if n !~ '^[0-9]{1,6}$' or km is null or km !~ '^[0-9]{1,9}$' then
    raise exception 'TMH_MILEAGE_INVALID' using errcode='23514';
  end if;
  n:=(n::integer)::text;
  if mark->>'key' is distinct from s||'|'||n or mark->>'km' is distinct from (km::integer)::text then
    raise exception 'TMH_MILEAGE_SNAPSHOT_MISMATCH' using errcode='23514';
  end if;
  perform tmh_test_mileage_internal.accept_measurement(s,n,km::integer,new.id,new.owner_id);
  return new;
end;
$$;
