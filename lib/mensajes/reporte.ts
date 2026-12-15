import type { Cierre, CierreLocal, Dormido, Resumen } from "../consultas";
import { DIA, diaCorto, hora, pesos } from "../formato";
import { CATEGORIAS, CATEGORIAS_EN_ORDEN, EFECTIVO, nombreLocal } from "../negocio";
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

type Caja = Omit<CierreLocal, "local" | "arqueo">;

/** "Contado: $139.000, faltan $500", o que todavía no contó. */
function arqueo(l: CierreLocal): string[] {
  const a = l.arqueo;
  if (!a) return [`${nombreLocal(l.local)} todavía no contó la caja`];
  const cuanto = Math.abs(a.diferencia);
  const resultado = a.diferencia === 0 ? "coincide" : `${a.diferencia < 0 ? "faltan" : "sobran"} ${pesos(cuanto)}`;
  return [
    `Contado: ${pesos(a.contado)}, ${resultado}`,
    ...(a.nota ? [`Nota: ${a.nota}`] : []),
    ...(a.cambioDespues ? ["Hubo movimientos en efectivo después de contar"] : []),
  ];
}

/** La caja de un local, con el arqueo al final. */
const cajaDe = (l: CierreLocal) => `*${nombreLocal(l.local)}*\n${porMedio(l)}\n${arqueo(l).join("\n")}`;

/** "Gastos: $40.000 (Insumos $28.000, Personal $12.000)", y lo que no salió de la caja. */
function gastos(c: Caja): string[] {
  if (c.gastos === 0) return ["Gastos: $0"];
  const partes = CATEGORIAS_EN_ORDEN.filter((k) => c.porCategoria[k] > 0).map(
    (k) => `${CATEGORIAS[k].nombre} ${pesos(c.porCategoria[k])}`,
  );
  const sinEfectivo = c.gastos - c.gastosEfectivo;
  return [
    `Gastos: ${pesos(c.gastos)} (${partes.join(", ")})`,
    ...(sinEfectivo > 0 ? [`Pagado sin efectivo: ${pesos(sinEfectivo)} (no sale de la caja)`] : []),
  ];
}

/** Efectivo y cada medio que tuvo movimiento, gastos y lo que queda en la caja. */
function porMedio(c: Caja): string {
  const medios = c.medios.filter((m) => m.id === EFECTIVO || c.porMedio[m.id] > 0).map(
    (m) => `${m.nombre}: ${pesos(c.porMedio[m.id])}`,
  );
  return [
    ...medios,
    ...gastos(c),
    `Efectivo en caja: ${pesos(c.enCaja)}`,
    ...(c.porCobrar > 0 ? [`Por cobrar: ${pesos(c.porCobrar)}`] : []),
  ].join("\n");
}

export const caja = (c: Cierre, ahora: number) =>
  `La caja de hoy, hasta las ${hora(ahora)}:\n\n` +
  c.locales.map(cajaDe).join("\n\n") +
  `\n\n*Los dos juntos*\nCobrado: ${pesos(c.cobrado)}\nEfectivo en caja: ${pesos(c.enCaja)}`;

/** `recontactar`: los avisos del seguimiento que el equipo tiene abiertos. */
export const reporte = (r: Resumen, ahora: number, recontactar: number, c: Cierre) =>
  `Así cerró el ${diaCorto(ahora)}:\n\n${porLocal(r, ahora)}\n\n` +
  `*Los dos juntos*\n${pesos(r.total)} · ${autos(r.autos)}\n${comparar(r.total, r.totalAntes, ahora)}\n` +
  // Los gastos conjuntos no son de ningún local: van con los dos (S33).
  (c.conjuntos > 0 ? `Gastos conjuntos: ${pesos(c.conjuntos)} (no salen de ninguna caja)\n` : "") +
  "\n" +
  `*Caja*\n\n${c.locales.map(cajaDe).join("\n\n")}` +
  (recontactar > 0 ? `\n\n${paraRecontactar(recontactar)}` : "");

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
