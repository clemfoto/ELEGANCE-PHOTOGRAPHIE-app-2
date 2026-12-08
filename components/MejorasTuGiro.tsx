"use client";
import { useEffect, useRef } from "react";

const WIDGET = "https://oficina-tugiro.netlify.app/mejoras-widget.js";

/**
 * Formulario MEJORAS de Tu Giro Digital: las solicitudes de cambios llegan directo a la oficina de Tu Giro.
 * El widget se carga de nuevo en cada visita a la página (la navegación de Next.js no recarga el documento).
 */
export default function MejorasTuGiro({ token }: { token: string }) {
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const contenedor = caja.current;
    if (!contenedor) return;
    const script = document.createElement("script");
    script.src = WIDGET;
    script.async = true;
    script.dataset.token = token;
    script.dataset.contenedor = "#tugiro-mejoras";
    script.dataset.color = "#4A565D";
    document.body.appendChild(script);
    return () => {
      script.remove();
      contenedor.replaceChildren();
    };
  }, [token]);

  return <div id="tugiro-mejoras" ref={caja} />;
}
