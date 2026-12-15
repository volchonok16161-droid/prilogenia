create or replace function tmh_test_center_plan.classify(t text)
returns text
language sql
immutable
set search_path to ''
as $function$
 select case
 when lower(t) like '%гидродемпфер%' then 'hydro'
 when lower(t) like '%комплексный%' then 'complex'
 when lower(t) ~ 'рт[[:space:]]*[-–—]?[[:space:]]*130' then 'rt130'
 when lower(t) ~ '(^|[^а-яё])ондцэ([^а-яё]|$)' then 'ondce'
 when lower(t) ~ '(^|[^а-яё])кмб([^а-яё]|$)' then 'kmb'
 when lower(t) ~ '(^|[^а-яё])бцв([^а-яё]|$)' then 'bcv'
 when lower(t) ~ '(^|[^а-яё])би([^а-яё]|$)' then 'bi'
 else null end
$function$;

insert into tmh_test_center_plan.rules(code,title,mode,repairs)
values ('rt130','РТ-130','k_mvs2yl66',array['ТО-2','ТР-1','ТР-2','ТР-3']::text[])
on conflict (code) do update
set title=excluded.title, mode=excluded.mode, repairs=excluded.repairs;
