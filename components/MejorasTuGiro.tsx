"use client";
import { useEffect, useRef } from "react";

const WIDGET = "https://oficina-tugiro.netlify.app/mejoras-widget.js";
const COLOR = "#4A565D";

type Widget = { version: string; montar: (opts: { token: string; contenedor: HTMLElement; color?: string }) => unknown };
declare global {
  interface Window { TuGiroMejoras?: Widget }
}

/**
 * Formulario MEJORAS de Tu Giro Digital: las solicitudes de cambios llegan directo a la oficina de Tu Giro.
 * El script se carga una sola vez por sesión y se monta solo en el div. Al volver a la página (la navegación de
 * Next.js no recarga el documento) ya no se vuelve a ejecutar, así que se monta con window.TuGiroMejoras.montar.
 */
export default function MejorasTuGiro({ token }: { token: string }) {
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const contenedor = caja.current;
    if (!contenedor) return;
    if (window.TuGiroMejoras?.montar) {
      window.TuGiroMejoras.montar({ token, contenedor, color: COLOR });
      return;
    }
    if (document.querySelector(`script[src="${WIDGET}"]`)) return; // ya se está descargando
    const script = document.createElement("script");
    script.src = WIDGET;
    script.async = true;
    script.dataset.token = token;
    script.dataset.contenedor = "#tugiro-mejoras";
    script.dataset.color = COLOR;
    document.body.appendChild(script);
  }, [token]);

  return <div id="tugiro-mejoras" ref={caja} />;
}
