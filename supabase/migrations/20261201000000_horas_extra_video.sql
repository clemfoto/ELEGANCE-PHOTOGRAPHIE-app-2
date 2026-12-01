-- Horas extra de video por cliente (ficha del cliente → Costo y pagos).
--
-- * clientes.horas_extra_video: cuántas horas extra de video pidió el cliente (admite medias horas).
-- * clientes.precio_hora_video: precio por hora, sin impuestos.
-- * clientes_totales: el subtotal (y con él depósito, balance, impuestos y total) suma
--   horas × precio por hora; columna nueva horas_video_monto al final.

alter table public.clientes
  add column horas_extra_video numeric(5,2) check (horas_extra_video is null or horas_extra_video >= 0),
  add column precio_hora_video numeric(12,2) check (precio_hora_video is null or precio_hora_video >= 0);

create or replace view public.clientes_totales with (security_invoker = true) as
select c.id,
       p.subtotal,
       coalesce(c.deposito, 0)                                              as deposito,
       d.iva                                                                as deposito_iva,
       d.extra                                                              as deposito_extra,
       coalesce(c.deposito, 0) + d.iva + d.extra                            as deposito_total,
       b.base                                                               as balance_base,
       b.iva                                                                as balance_iva,
       b.extra                                                              as balance_extra,
       b.base + b.iva + b.extra                                             as balance,
       d.iva + b.iva                                                        as iva,
       d.extra + b.extra                                                    as extra,
       coalesce(c.deposito, 0) + d.iva + d.extra + b.base + b.iva + b.extra as total,
       hv.monto                                                             as horas_video_monto
from public.clientes c
cross join lateral (
  select round(coalesce(c.horas_extra_video, 0) * coalesce(c.precio_hora_video, 0), 2) as monto
) hv
cross join lateral (
  select coalesce(case when count(cs.precio) > 0 then sum(cs.precio) end, c.costo, 0) + hv.monto as subtotal
  from public.cliente_servicios cs
  where cs.cliente_id = c.id
) p
cross join lateral (
  select case when c.deposito_iva then round(coalesce(c.deposito, 0) * 0.16, 2) else 0 end   as iva,
         round(coalesce(c.deposito, 0) * coalesce(c.deposito_extra, 0), 2)                 as extra
) d
cross join lateral (
  select x.base,
         case when c.balance_iva then round(x.base * 0.16, 2) else 0 end as iva,
         round(x.base * coalesce(c.balance_extra, 0), 2)                 as extra
  from (select p.subtotal - coalesce(c.deposito, 0) as base) x
) b;
