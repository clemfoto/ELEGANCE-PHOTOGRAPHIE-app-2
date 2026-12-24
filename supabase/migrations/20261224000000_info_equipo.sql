-- «Información importante para el equipo»: notas internas sobre la pareja (ficha del cliente →
-- Costo y pagos, debajo del resumen del servicio). No va en el contrato; va en el aviso del
-- grupo de Telegram. «solicitud especial» (resumen del servicio) es lo que va en el contrato,
-- con el título «Special requests».

alter table public.clientes add column if not exists info_equipo text;

-- Campo en el esquema de la app, justo después de «solicitud especial»
update public.app_esquema e
set definicion = jsonb_set(e.definicion, '{fields}', (
  select jsonb_agg(x.f order by x.o)
  from (
    select t.f, t.n * 2 as o
      from jsonb_array_elements(e.definicion->'fields') with ordinality as t(f, n)
    union all
    select jsonb_build_object('id', 'fldEPclienInfoEq1', 'name', 'Información importante para el equipo', 'type', 'multilineText',
                              'description', 'Notas internas sobre la pareja. No va en el contrato; se manda al grupo de Telegram con el aviso del cliente.'),
           coalesce((select t.n * 2 + 1 from jsonb_array_elements(e.definicion->'fields') with ordinality as t(f, n)
                      where t.f->>'id' = 'fldPnRUSZKOqXtkFG'), 100000)
  ) x
))
where e.id = 'tbl6nQUYzRSY8PWZ4'
  and not exists (select 1 from jsonb_array_elements(e.definicion->'fields') f where f->>'id' = 'fldEPclienInfoEq1');

-- «solicitud especial»: aclara que va en el contrato
update public.app_esquema e
set definicion = jsonb_set(e.definicion, '{fields}', (
  select jsonb_agg(case when t.f->>'id' = 'fldPnRUSZKOqXtkFG'
                        then t.f || jsonb_build_object('description', 'Va en el contrato, en «Special requests», y en el aviso del grupo.')
                        else t.f end order by t.n)
  from jsonb_array_elements(e.definicion->'fields') with ordinality as t(f, n)
))
where e.id = 'tbl6nQUYzRSY8PWZ4';
