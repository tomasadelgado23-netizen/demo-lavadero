import type { Cierre, CierreLocal, Dormido, Resumen } from "../consultas";
import { DIA, diaCorto, diaSemana, hora, pesos } from "../formato";
import { EFECTIVO, nombreLocal } from "../negocio";
import { diferencia } from "./caja";
import { autos } from "./comun";

/** "18% más que el martes pasado" */
function comparar(total: number, antes: number, ahora: number): string {
  if (antes === 0) return "sin datos de la semana pasada";
  const referencia = `el ${diaCorto(ahora - 7 * DIA)}`;
  const pct = Math.round(((total - antes) / antes) * 100);
  return pct === 0 ? `igual que ${referencia}` : `${Math.abs(pct)}% ${pct > 0 ? "más" : "menos"} que ${referencia}`;
}

const porLocal = (r: Resumen, ahora: number) =>
  r.locales
    .map((l) => `*${nombreLocal(l.local)}*\n${pesos(l.total)} · ${autos(l.autos)}\n${comparar(l.total, l.totalAntes, ahora)}`)
    .join("\n\n");

/** "+12%", "-15%" o "igual"; `null` sin datos de la semana pasada. */
function variacion(total: number, antes: number): string | null {
  if (antes === 0) return null;
  const pct = Math.round(((total - antes) / antes) * 100);
  return pct === 0 ? "igual" : `${pct > 0 ? "+" : "-"}${Math.abs(pct)}%`;
}

/** La línea del total: "(+16% vs el martes pasado)". */
function contraLaSemana(r: Resumen, ahora: number): string {
  const contra = `el ${diaSemana(ahora - 7 * DIA)} pasado`;
  const v = variacion(r.total, r.totalAntes);
  return v === null ? `(sin datos del ${contra.slice(3)})` : v === "igual" ? `(igual que ${contra})` : `(${v} vs ${contra})`;
}

/** Algo para mirar en la caja: faltó plata, no se contó o se movió efectivo después de contar. */
const raro = (l: CierreLocal) => l.faltaContar || (l.arqueo !== null && (l.arqueo.diferencia < 0 || l.arqueo.cambioDespues));

/** "Local 1: $52.000 en caja · faltan $2.000 (faltó cambio)". */
function lineaCaja(l: CierreLocal): string {
  const a = l.arqueo;
  const estado = a
    ? [a.diferencia === 0 ? "contada, coincide" : `${diferencia(a.diferencia)}${a.nota ? ` (${a.nota})` : ""}`,
       ...(a.cambioDespues ? ["hubo movimientos después de contar"] : [])]
    : l.faltaContar ? ["todavía no contó la caja"] : [];
  return [`${nombreLocal(l.local)}: ${pesos(l.enCaja)} en caja`, ...estado].join(" · ");
}

/** Solo si algo está raro: "↳ Efectivo $60.000, Transferencia $50.000. Gastos $28.000, $8.000 en efectivo". */
function detalle(l: CierreLocal): string {
  const medios = l.medios.filter((m) => m.id === EFECTIVO || l.porMedio[m.id] > 0).map((m) => `${m.nombre} ${pesos(l.porMedio[m.id])}`);
  const gastos =
    l.gastos === 0 ? "Sin gastos"
    : l.sinEfectivo === 0 ? `Gastos ${pesos(l.gastos)}, todo en efectivo`
    : l.gastosEfectivo === 0 ? `Gastos ${pesos(l.gastos)}, nada en efectivo`
    : `Gastos ${pesos(l.gastos)}, ${pesos(l.gastosEfectivo)} en efectivo`;
  return `↳ ${medios.join(", ")}. ${gastos}`;
}

/**
 * El resumen de las 21 (S7), para leer en el celular sin scrollear: el total de
 * los dos, una línea por local, la caja en una línea por local y el detalle solo
 * del local que tiene algo raro. Si no hay nada raro, el detalle está en Finanzas.
 * `recontactar`: los avisos del seguimiento que el equipo tiene abiertos.
 */
export function reporte(r: Resumen, ahora: number, recontactar: number, c: Cierre): string {
  const hayRaro = c.locales.some(raro);
  return [
    `Así cerró el ${diaCorto(ahora)}: *${pesos(r.total)} · ${autos(r.autos)}* ${contraLaSemana(r, ahora)}`,
    // Lo lavado que todavía no se pagó: Finanzas cuenta como ingreso solo lo cobrado.
    ...(c.porCobrar > 0 ? [`Cobrado ${pesos(c.cobrado)} · falta cobrar ${pesos(c.porCobrar)}`] : []),
    ...r.locales.map((l) => {
      const v = variacion(l.total, l.totalAntes);
      return `${nombreLocal(l.local)}: ${pesos(l.total)} · ${autos(l.autos)}${v ? ` (${v})` : ""}`;
    }),
    "",
    "*Caja*, efectivo sin el fondo:",
    ...c.locales.flatMap((l) => [lineaCaja(l), ...(raro(l) ? [detalle(l)] : [])]),
    // Los gastos conjuntos no son de ningún local (S33).
    ...(c.conjuntos > 0 ? [`Gastos conjuntos: ${pesos(c.conjuntos)} (no salen de ninguna caja)`] : []),
    ...(recontactar > 0 ? [paraRecontactar(recontactar)] : []),
    ...(hayRaro ? [] : ["Detalle en Finanzas."]),
  ].join("\n");
}

export const paraRecontactar = (n: number) =>
  n === 1 ? "Hoy hay 1 cliente para recontactar." : `Hoy hay ${n} clientes para recontactar.`;

export const facturacionHoy = (r: Resumen, ahora: number) =>
  `Hoy, hasta las ${hora(ahora)}:\n\n${porLocal(r, ahora)}\n\n` +
  `En total, ${pesos(r.total)}. Comparo contra la misma hora de la semana pasada.`;

export function quienNoVuelve(lista: Dormido[]): string {
  if (lista.length === 0) return "Nadie: todos tus clientes vinieron en los últimos 30 días.";
  const filas = lista.slice(0, 5).map((d) => `• ${d.cliente.nombre ?? "Sin nombre"}, ${d.cliente.autos.join(" y ")}: ${d.dias} días`);
  const resto = lista.length > 5 ? `\ny ${lista.length - 5} más.` : "";
  const titulo =
    lista.length === 1
      ? "1 cliente no viene hace más de 30 días:"
      : `${lista.length} clientes no vienen hace más de 30 días:`;
  return `${titulo}\n\n${filas.join("\n")}${resto}\n\nDesde Clientes les podés mandar una promo.`;
}

export const duenoNoEntiendo =
  "Eso todavía no te lo sé contestar. Preguntame cuánto facturaste hoy en cada local, cómo cerró la caja, o quién no vuelve hace un mes.";
