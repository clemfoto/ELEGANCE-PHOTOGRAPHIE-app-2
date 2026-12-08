import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import MejorasTuGiro from "@/components/MejorasTuGiro";

export const metadata = { title: "Mejoras de la app" };

/** Solicitudes de cambios y mejoras de la app para Tu Giro Digital (solo administrador). */
export default async function Mejoras() {
  await requireAdmin();
  // El token identifica esta app ante la oficina de Tu Giro. Vive en Netlify, no en el código (el repositorio es público).
  const token = process.env.MEJORAS_TUGIRO_TOKEN?.trim();
  return (
    <>
      <header className="cabecera cabecera-ficha">
        <Link href="/mas" className="volver">‹ Más</Link>
        <h1 className="titulo">Mejoras de la app</h1>
      </header>
      {token ? (
        <MejorasTuGiro token={token} />
      ) : (
        <section className="tarjeta bloque">
          <p className="error">Falta la variable MEJORAS_TUGIRO_TOKEN en Netlify.</p>
        </section>
      )}
    </>
  );
}
