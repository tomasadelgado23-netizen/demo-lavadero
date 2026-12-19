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
