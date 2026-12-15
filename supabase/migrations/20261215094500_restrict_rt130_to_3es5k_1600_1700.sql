-- Restrict RT-130 to the locomotive cohort it was designed for.
-- Eligibility still requires the source risk-zone label and one of TR-1/TR-2/TR-3.
do $migration$
declare
  v_def text;
  v_old text := 'where code=any(v_codes) and repairs && tmh_test_center_plan.repair_codes(v_repair);';
  v_new text := 'where code=any(v_codes) and repairs && tmh_test_center_plan.repair_codes(v_repair) and (code<>''rt130'' or (v_series=''3ЭС5К'' and v_number between 1600 and 1700));';
begin
  select pg_get_functiondef('tmh_test_center_plan.ingest(date,text,text,integer,jsonb,uuid)'::regprocedure) into v_def;
  if position(v_new in v_def)>0 then
    return;
  end if;
  if position(v_old in v_def)=0 then
    raise exception 'Expected eligibility expression in tmh_test_center_plan.ingest() was not found';
  end if;
  execute replace(v_def,v_old,v_new);
end
$migration$;

update tmh_test_center_plan.rules
set title='Чек-лист проверки РТ-130 (только 3ЭС5К №1600–1700; по зоне риска и виду ремонта)',
    repairs=array['ТР-1','ТР-2','ТР-3']::text[]
where code='rt130';

with recalculated as (
 select o.id,
  coalesce(array_agg(distinct r.code order by r.code) filter(where r.code is not null),array[]::text[]) eligible
 from tmh_test_center_plan.observations o
 join tmh_test_center_plan.locomotives l on l.id=o.locomotive_id
 left join tmh_test_center_plan.labels lb on lb.id=any(o.source_labels)
 left join tmh_test_center_plan.rules r
  on r.code=lb.code
 and r.repairs && tmh_test_center_plan.repair_codes(o.repair)
 and (r.code<>'rt130' or (l.series='3ЭС5К' and l.number between 1600 and 1700))
 where o.to_import is null and o.present
 group by o.id
)
update tmh_test_center_plan.observations o
set eligible_codes=recalculated.eligible
from recalculated
where o.id=recalculated.id
and o.eligible_codes is distinct from recalculated.eligible;
