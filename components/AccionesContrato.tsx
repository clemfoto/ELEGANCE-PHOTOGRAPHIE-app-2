"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { descartarContrato, firmarContrato, prepararContrato, prepararInvoiceBalance, type Resultado } from "@/app/(app)/t/pagos";

/**
 * Botones del contrato de TuGiroSuite: preparar (con o sin dron), descartar el borrador, firmar
 * cuando el cliente ya firmó y borrar uno ya enviado para generar otro (en TuGiroSuite queda
 * anulado; lo enviado sigue en «Documentos enviados»). Qué documentos se mandan se elige en EnviarDocumentos.
 */
export default function AccionesContrato({ id, modo }: { id: string; modo: "preparar" | "revisar" | "firmar" | "reenviar" | "enviado" }) {
  const router = useRouter();
  const [pendiente, empezar] = useTransition();
  const [dron, setDron] = useState(false);
  const [error, setError] = useState("");

  const correr = (fn: () => Promise<Resultado>, confirmar?: string) => {
    if (confirmar && !confirm(confirmar)) return;
    setError("");
    empezar(async () => {
      const r = await fn();
      if (r.error) setError(r.error);
      router.refresh();
    });
  };

  // Invoice del balance: se prepara cuando toca cobrarlo y se manda solo, desde «Documentos a enviar»
  const invoiceBalance = modo !== "preparar" && (
    <button
      type="button"
      className="btn btn-secundario btn-bloque"
      disabled={pendiente}
      onClick={() =>
        correr(
          () => prepararInvoiceBalance(id),
          "¿Preparar el invoice del balance con los montos de «Costo y pagos»? Si ya había uno sin enviar, se sustituye.",
        )
      }
    >
      {pendiente ? "…" : "Preparar invoice del balance"}
    </button>
  );

  // Contrato ya enviado: se borra para generar otro con los datos actuales
  const borrarEnviado = (
    <button
      type="button"
      className="btn btn-secundario btn-bloque btn-peligro"
      disabled={pendiente}
      onClick={() =>
        correr(
          () => descartarContrato(id),
          "¿Borrar este contrato y su invoice para generar otros? Lo que ya se envió se queda en «Documentos enviados» como anulado y el cliente ya no podrá firmarlo.",
        )
      }
    >
      {pendiente ? "…" : "Borrar y volver a generar"}
    </button>
  );

  if (modo === "enviado") {
    return (
      <>
        {invoiceBalance}
        {borrarEnviado}
        {error && <p className="error">{error}</p>}
      </>
    );
  }
  if (modo === "firmar" || modo === "reenviar") {
    return (
      <>
        <button
          type="button"
          className={`btn btn-bloque ${modo === "firmar" ? "btn-primario" : "btn-secundario"}`}
          disabled={pendiente}
          onClick={() =>
            correr(
              () => firmarContrato(id),
              modo === "firmar"
                ? "¿Firmar el contrato y mandar la versión final al cliente y a Elegance? Revisa antes los documentos."
                : "¿Mandar otra vez la versión final firmada al cliente y a Elegance?",
            )
          }
        >
          {pendiente ? "Enviando…" : modo === "firmar" ? "Firmar y enviar" : "Reenviar documentos firmados"}
        </button>
        {invoiceBalance}
        {borrarEnviado}
        {error && <p className="error">{error}</p>}
      </>
    );
  }
  return (
    <>
      {modo === "preparar" ? (
        <div className="form">
          <label className="campo campo-check">
            <span className="campo-label">Incluye dron</span>
            <input type="checkbox" checked={dron} onChange={(e) => setDron(e.target.checked)} />
          </label>
          <button type="button" className="btn btn-primario btn-bloque" disabled={pendiente} onClick={() => correr(() => prepararContrato(id, dron))}>
            {pendiente ? "Preparando…" : `Preparar contrato e invoice${dron ? " (con dron)" : ""}`}
          </button>
        </div>
      ) : (
        <>
          <button
            type="button"
            className="btn btn-secundario btn-bloque"
            disabled={pendiente}
            onClick={() => correr(() => descartarContrato(id), "¿Descartar este contrato? Podrás preparar otro.")}
          >
            {pendiente ? "…" : "Descartar borrador"}
          </button>
          {invoiceBalance}
        </>
      )}
      {error && <p className="error">{error}</p>}
    </>
  );
}
