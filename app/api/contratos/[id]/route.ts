import { NextResponse, type NextRequest } from "next/server";
import { getUsuario } from "@/lib/auth";
import { esAdmin } from "@/lib/esquema";
import { leerPagos } from "@/lib/pagos";
import { contratoEnviado } from "@/lib/envios";
import { pdfContrato } from "@/lib/tugirosuite";

/**
 * PDF del contrato o del invoice de un cliente, para revisarlo antes de enviarlo (solo administradores).
 * `no`: un contrato anterior del cliente (borrado y vuelto a generar), solo si se le llegó a enviar.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const u = await getUsuario();
  if (!u) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  if (!esAdmin(u)) return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
  const id = (await params).id;
  const p = await leerPagos(id);
  const pedido = req.nextUrl.searchParams.get("no");
  const no = pedido && pedido !== p?.contrato ? ((await contratoEnviado(id, pedido)) ? pedido : null) : p?.contrato;
  if (!no) return NextResponse.json({ error: "Este cliente no tiene contrato" }, { status: 404 });
  try {
    const r = await pdfContrato(no, req.nextUrl.searchParams.get("doc") ?? "");
    return new Response(r.body, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": r.headers.get("content-disposition") ?? "inline",
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
