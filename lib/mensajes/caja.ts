import type { Cierre, CierreLocal } from "../consultas";
import { hora, pesos } from "../formato";
import { CATEGORIAS, CATEGORIAS_EN_ORDEN, EFECTIVO, nombreLocal } from "../negocio";

type Caja = Omit<CierreLocal, "local" | "arqueo" | "faltaContar">;

/** "faltan $500", "sobran $500" o "coincide". */
export const diferencia = (d: number) => (d === 0 ? "coincide" : `${d < 0 ? "faltan" : "sobran"} ${pesos(Math.abs(d))}`);

/** "Contado: $139.000, faltan $500"; que todavía no contó, solo si ya cerró y movió efectivo (S6). */
function arqueo(l: CierreLocal): string[] {
  const a = l.arqueo;
  if (!a) return l.faltaContar ? [`${nombreLocal(l.local)} todavía no contó la caja`] : [];
  return [
    `Contado: ${pesos(a.contado)}, ${diferencia(a.diferencia)}`,
    ...(a.nota ? [`Nota: ${a.nota}`] : []),
    ...(a.cambioDespues ? ["Hubo movimientos en efectivo después de contar"] : []),
  ];
}

/** "Gastos: $40.000 (Insumos $28.000, Personal $12.000)", y lo que no salió de la caja. */
function gastos(c: Caja): string[] {
  if (c.gastos === 0) return ["Gastos: $0"];
  const partes = CATEGORIAS_EN_ORDEN.filter((k) => c.porCategoria[k] > 0).map(
    (k) => `${CATEGORIAS[k].nombre} ${pesos(c.porCategoria[k])}`,
  );
  return [
    `Gastos: ${pesos(c.gastos)} (${partes.join(", ")})`,
    ...(c.sinEfectivo > 0 ? [`Pagado sin efectivo: ${pesos(c.sinEfectivo)} (no sale de la caja)`] : []),
  ];
}

/** Efectivo y cada medio que tuvo movimiento, gastos, lo que queda en la caja y, aparte, lo pendiente. */
function porMedio(c: Caja): string {
  const medios = c.medios.filter((m) => m.id === EFECTIVO || c.porMedio[m.id] > 0).map(
    (m) => `${m.nombre}: ${pesos(c.porMedio[m.id])}`,
  );
  return [
    ...medios,
    ...gastos(c),
    `Efectivo en caja: ${pesos(c.enCaja)}`,
    // No es plata que entró: se dice como pendiente.
    ...(c.porCobrar > 0 ? [`Falta cobrar: ${pesos(c.porCobrar)} (todavía no entró)`] : []),
  ].join("\n");
}

/** La caja de un local, con el arqueo al final. */
const cajaDe = (l: CierreLocal) => [`*${nombreLocal(l.local)}*`, porMedio(l), ...arqueo(l)].join("\n");

/** Lo que contesta el bot a «¿Cómo cerró la caja?»: el detalle de cada local. */
export const caja = (c: Cierre, ahora: number) =>
  `La caja de hoy, hasta las ${hora(ahora)}:\n\n` +
  c.locales.map(cajaDe).join("\n\n") +
  `\n\n*Los dos juntos*\nCobrado: ${pesos(c.cobrado)}\nEfectivo en caja: ${pesos(c.enCaja)}`;
