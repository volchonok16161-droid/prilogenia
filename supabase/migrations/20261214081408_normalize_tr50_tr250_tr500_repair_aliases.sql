create or replace function tmh_test_center_plan.repair_codes(t text)
returns text[]
language sql
immutable
set search_path to ''
as $function$
 select coalesce(array_agg(distinct normalized order by normalized),array[]::text[])
 from (
  select case
   when upper(m[1])='ТР' and m[2]='50' then 'ТР-1'
   when upper(m[1])='ТР' and m[2]='250' then 'ТР-2'
   when upper(m[1])='ТР' and m[2]='500' then 'ТР-3'
   else upper(m[1])||'-'||m[2]
  end as normalized
  from regexp_matches(upper(replace(replace(t,'–','-'),'—','-')),'(ТО|ТР)[[:space:]]*-[[:space:]]*([0-9]+)','g') as m
 ) q
$function$;
