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
  from regexp_matches(
   upper(replace(replace(split_part(coalesce(t,''),'+',1),'–','-'),'—','-')),
   '(ТО|ТР)[[:space:]]*-[[:space:]]*([0-9]+)','g'
  ) as m
 ) q
$function$;

update tmh_test_center_plan.rules
set repairs=array['ТР-1','ТР-2','ТР-3']::text[]
where code='rt130';

update tmh_test_center_plan.rules
set repairs=array['ТО-2','ТР-1','ТР-2','ТР-3']::text[]
where code='ondce';

with recalculated as (
 select o.id,
  coalesce(array_agg(distinct r.code order by r.code)
   filter(where r.code is not null),array[]::text[]) as eligible
 from tmh_test_center_plan.observations o
 left join tmh_test_center_plan.labels lb on lb.id=any(o.source_labels)
 left join tmh_test_center_plan.rules r
  on r.code=lb.code
 and r.repairs && tmh_test_center_plan.repair_codes(o.repair)
 where o.to_import is null and o.present
 group by o.id
)
update tmh_test_center_plan.observations o
set eligible_codes=recalculated.eligible
from recalculated
where o.id=recalculated.id
 and o.eligible_codes is distinct from recalculated.eligible;

insert into tmh_test_center_plan.assignments(case_id,code,first_import)
select o.case_id,'ondce',o.from_import
from tmh_test_center_plan.observations o
where o.to_import is null and o.present and not o.needs_review
 and 'ondce'=any(o.eligible_codes)
 and not exists(select 1 from tmh_test_center_plan.assignments a where a.case_id=o.case_id and a.code='ondce')
on conflict do nothing;
