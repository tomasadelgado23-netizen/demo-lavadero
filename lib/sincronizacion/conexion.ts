import type { EstadoReloj } from "./reloj";

/** Lo único que dura un momento: se muestra sin correr la pantalla (QA total, S9). */
export const GUARDANDO = "Guardando…";

/**
 * Lo que se muestra de la conexión: nada si está todo guardado en el servidor (S4).
 * Si no se pudo guardar la cola en el equipo, eso primero: al recargar se perdería.
 * Con conexión, el reloj del equipo corrido respecto del servidor (`reloj`, prueba profunda D1) y
 * un cambio que el servidor no puede guardar todavía (`trabados`) se avisan; si pasan las dos, las dos.
 */
export function textoDeConexion(f: { conectado: boolean; guardando: boolean; pendientes: number; trabados?: number; sinGuardarEnEquipo?: boolean; reloj?: EstadoReloj }): string | null {
  if (f.sinGuardarEnEquipo) return "No se pudo guardar en este equipo";
  if (!f.conectado) return f.pendientes === 0 ? "Sin conexión" : `Sin conexión, ${f.pendientes} ${f.pendientes === 1 ? "pendiente" : "pendientes"}`;
  const n = f.trabados ?? 0;
  const trabados = n === 1 ? "Un cambio no se pudo guardar todavía. Se sigue intentando." : n > 1 ? `${n} cambios no se pudieron guardar todavía. Se sigue intentando.` : null;
  if (f.reloj) return [`El reloj de este equipo está ${f.reloj}. Corregí la fecha y hora de la compu.`, trabados].filter(Boolean).join(" ");
  if (trabados) return trabados;
  return f.guardando || f.pendientes > 0 ? GUARDANDO : null;
}

/** Para el dueño, en Ajustes: acciones que el servidor aceptó y ya no pudo volver a aplicar (siguen guardadas). */
export function avisoDeFallidas(e: { fallidas?: readonly unknown[] }): string | null {
  const n = e.fallidas?.length ?? 0;
  if (n === 0) return null;
  return n === 1 ? "Hay 1 cambio que no se pudo aplicar." : `Hay ${n} cambios que no se pudieron aplicar.`;
}

/** Al salir con cambios que el servidor no tiene: se borran del equipo, así que se avisa (S3, S4). */
export function avisoAlSalir(pendientes: number): string | null {
  if (pendientes === 0) return null;
  return pendientes === 1 ? "Hay 1 cambio sin guardar. Si salís ahora se pierde." : `Hay ${pendientes} cambios sin guardar. Si salís ahora se pierden.`;
}
