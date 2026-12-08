import Link from "next/link";
import { getRegistros, type AirRecord } from "@/lib/datos";
import { cfg, type Contexto } from "@/lib/contexto";
import { campoPrincipal, rutaTabla, textoPrincipal } from "@/lib/esquema";
import { fecha, moneda } from "@/lib/formato";
import { aNumero, suma, val } from "@/lib/lista";
import { GALERIAS, TABLAS } from "@/config/galerias";

type Extra = { id: string; nombre: string; total: number; deposito: number; pendiente: number };

export default async function Contabilidad({ ctx, regs }: { ctx: Contexto; regs: AirRecord[] }) {
  const principal = campoPrincipal(ctx.t);
  const fTotal = cfg(ctx, "total");
  const fDep = cfg(ctx, "deposito");
  const fPend = cfg(ctx, "pendiente");
  // Clientes con precio que todavía no tienen fila en Contabilidad
  const n = (clave: string) => String(ctx.g[clave] ?? "");
  const enlazados = new Set<string>();
  for (const r of await getRegistros(ctx.t.id)) for (const id of (r.fields["Cliente"] as string[] | undefined) ?? []) enlazados.add(id);
  const clientes = await getRegistros(TABLAS.clientes);
  // Comisión del planner por cliente (solo informativa)
  const planners = new Map(
    clientes.map((c) => [
      c.id,
      {
        nombre: textoPrincipal(c.fields[n("clientePlanner")]),
        comision: aNumero(c.fields[n("clienteComision")]),
        subtotal: aNumero(c.fields[n("clienteSubtotal")]),
      },
    ]),
  );
  const textoPlanner = (ids: string[]) => {
    const ps = ids.map((id) => planners.get(id)).filter((p) => p && p.comision > 0) as { nombre: string; comision: number; subtotal: number }[];
    const comision = ps.reduce((s, p) => s + p.comision, 0);
    if (!(comision > 0)) return null;
    const subtotal = ps.reduce((s, p) => s + p.subtotal, 0);
    const nombres = [...new Set(ps.map((p) => p.nombre).filter(Boolean))].join(", ");
    const pct = subtotal > 0 ? ` · ${(Math.round((comision / subtotal) * 1000) / 10).toLocaleString("es-MX")} %` : "";
    return `Planner${nombres ? ` (${nombres})` : ""}: ${moneda(comision, fTotal)}${pct}`;
  };
  const extras: Extra[] = clientes
    .filter((c) => !enlazados.has(c.id) && aNumero(c.fields[n("clienteTotal")]) > 0)
    .map((c) => {
      const total = aNumero(c.fields[n("clienteTotal")]);
      return {
        id: c.id,
        nombre: ctx.enlaces.nombres[TABLAS.clientes]?.get(c.id) || textoPrincipal(c.fields[String(GALERIAS[TABLAS.clientes].nombre)]) || "Sin nombre",
        total,
        deposito: aNumero(c.fields[n("clienteDeposito")]),
        pendiente: c.fields[n("clienteDepositoPagado")] ? aNumero(c.fields[n("clienteBalance")]) : total,
      };
    });
  const rutaClientes = ctx.enlaces.rutas[TABLAS.clientes];
  const pendiente = suma(regs, fPend) + extras.reduce((s, e) => s + e.pendiente, 0);
  const conSaldo = regs.filter((r) => aNumero(val(r, fPend)) > 0).length + extras.filter((e) => e.pendiente > 0).length;
  const cobrado = suma(regs, fDep) + extras.reduce((s, e) => s + e.deposito, 0);
  const tarjetas = [
    ...regs.map((r) => ({ p: aNumero(val(r, fPend)), r, e: undefined as Extra | undefined })),
    ...extras.map((e) => ({ p: e.pendiente, r: undefined, e })),
  ].sort((a, b) => b.p - a.p);
  return (
    <>
      <div className="resumen">
        <span className="resumen-label">Total pendiente de cobro</span>
        <strong className="resumen-cifra">{moneda(pendiente, fPend) || "$0"}</strong>
        <span className="resumen-sub">
          {conSaldo} clientes con saldo · cobrado {moneda(cobrado, fDep) || "$0"}
        </span>
      </div>
      <div className="rejilla">
        {tarjetas.map(({ p, r, e }) => {
          if (e)
            return (
              <Link key={e.id} href={`${rutaClientes ?? "/t/clientes"}/${e.id}`} className="tarjeta tarjeta-link">
                <h3 className="tarjeta-titulo">{e.nombre}</h3>
                <dl className="cifras">
                  <div>
                    <dt>Total</dt>
                    <dd>{moneda(e.total, fTotal)}</dd>
                  </div>
                  <div>
                    <dt>Depósito</dt>
                    <dd>{moneda(e.deposito, fDep)}</dd>
                  </div>
                  <div>
                    <dt>Pendiente</dt>
                    <dd className={p > 0 ? "acento" : "ok"}>{moneda(p, fPend)}</dd>
                  </div>
                </dl>
                {textoPlanner([e.id]) && <p className="tarjeta-meta">{textoPlanner([e.id])}</p>}
                <p className="tarjeta-meta">Sin registro de pagos</p>
              </Link>
            );
          if (!r) return null;
          return (
            <Link key={r.id} href={`${rutaTabla(ctx.t)}/${r.id}`} className="tarjeta tarjeta-link">
              <h3 className="tarjeta-titulo">
                {((r.fields["Cliente"] as string[] | undefined) ?? []).map((id) => ctx.enlaces.nombres[TABLAS.clientes]?.get(id)).filter(Boolean).join(", ") ||
                  textoPrincipal(r.fields[principal.name]) ||
                  "Sin cliente"}
              </h3>
              <dl className="cifras">
                <div>
                  <dt>Total</dt>
                  <dd>{moneda(aNumero(val(r, fTotal)), fTotal)}</dd>
                </div>
                <div>
                  <dt>Depósito</dt>
                  <dd>{moneda(aNumero(val(r, fDep)), fDep)}</dd>
                </div>
                <div>
                  <dt>Pendiente</dt>
                  <dd className={p > 0 ? "acento" : "ok"}>{moneda(p, fPend)}</dd>
                </div>
              </dl>
              {textoPlanner((r.fields["Cliente"] as string[] | undefined) ?? []) && (
                <p className="tarjeta-meta">{textoPlanner((r.fields["Cliente"] as string[] | undefined) ?? [])}</p>
              )}
              <p className="tarjeta-meta">
                {val(r, cfg(ctx, "fechaBalance")) ? `Balance: ${fecha(val(r, cfg(ctx, "fechaBalance")))}` : "Sin fecha de balance"}
              </p>
            </Link>
          );
        })}
      </div>
    </>
  );
}
