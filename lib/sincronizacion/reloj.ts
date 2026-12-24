const partes = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Argentina/Cordoba",
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

/**
 * La hora del equipo en Córdoba, guardada como si fuera UTC: así es el reloj
 * de `Estado` (`ahora`). Es la hora que lleva cada comando: sin internet la
 * pone el equipo (S4).
 */
export function horaDePared(real: Date): number {
  const p = Object.fromEntries(partes.formatToParts(real).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second, real.getUTCMilliseconds());
}

/** Hasta cuántos ms de diferencia con el servidor el reloj del equipo está bien (prueba profunda, D1). */
export const DESFASE_MAXIMO = 10 * 60_000;
export type EstadoReloj = "adelantado" | "atrasado" | null;

/** Cuánto adelanta (+) o atrasa (−) el reloj del equipo (`local`, ms) respecto del header `Date` del servidor. `null` si no se puede leer. */
export function desfaseConServidor(fecha: string | null, local: number): number | null {
  const servidor = fecha === null ? NaN : Date.parse(fecha);
  return Number.isNaN(servidor) ? null : local - servidor;
}

/** Más de 10 min de diferencia: el equipo tiene la fecha o la hora mal. */
export const estadoDelReloj = (desfase: number | null): EstadoReloj =>
  desfase === null || Math.abs(desfase) <= DESFASE_MAXIMO ? null : desfase > 0 ? "adelantado" : "atrasado";
