import type { Cierre, CierreLocal, Resumen } from "../consultas";
import { DIA, diaSemana, inicioDelDia, MINUTO, pesos } from "../formato";
import { EFECTIVO, HORA_REPORTE } from "../negocio";
import type { LocalId } from "../tipos";

export type NumerosLocal = {
  local: LocalId;
  total: number;
  autos: number;
  /** "+67%", "-15%" o "igual"; `null` sin datos de la semana pasada. */
  variacion: string | null;
  /** Efectivo sin el fondo. */
  enCaja: number;
  /** Cómo está la caja: "faltan $2.000 (faltó cambio)", "contada, coincide", "todavía no contó la caja"… Vacío si no hay nada que decir. */
  caja: string[];
  /** Solo si algo está raro: "Efectivo $60.000, Transferencia $50.000. Gastos $28.000, $8.000 en efectivo". */
  detalle: string | null;
};

/** Las cifras del resumen de las 21 (S21): de acá salen el mensaje y la tarjeta de Finanzas. */
export type NumerosDelResumen = {
  total: number;
  autos: number;
  /** "+16% vs el martes pasado", "igual que el martes pasado" o "sin datos del martes pasado". */
  comparacion: string;
  /** "el martes pasado" */
  contra: string;
  cobrado: number;
  porCobrar: number;
  locales: NumerosLocal[];
  /** Gastos conjuntos de hoy: no salen de ninguna caja (S33). */
  conjuntos: number;
  /** Sueldos pagados hoy, de los dos locales y con cualquier medio: aparte de los gastos (sueldos, S4). */
  sueldos: number;
  recontactar: number;
  /** Las 21 de hoy, cuando sale. */
  sale: number;
  /** Ya son las 21: el resumen ya le llegó al dueño. */
  salio: boolean;
};

/** "faltan $500", "sobran $500" o "coincide". */
const diferencia = (d: number) => (d === 0 ? "coincide" : `${d < 0 ? "faltan" : "sobran"} ${pesos(Math.abs(d))}`);

/** "+12%", "-15%" o "igual"; `null` sin datos de la semana pasada. */
function variacion(total: number, antes: number): string | null {
  if (antes === 0) return null;
  const pct = Math.round(((total - antes) / antes) * 100);
  return pct === 0 ? "igual" : `${pct > 0 ? "+" : "-"}${Math.abs(pct)}%`;
}

/** Algo para mirar en la caja: faltó plata, no se contó o se movió efectivo después de contar. */
const raro = (l: CierreLocal) => l.faltaContar || (l.arqueo !== null && (l.arqueo.diferencia < 0 || l.arqueo.cambioDespues));

function estadoCaja(l: CierreLocal): string[] {
  const a = l.arqueo;
  if (!a) return l.faltaContar ? ["todavía no contó la caja"] : [];
  // Lo contado ya no se compara con el efectivo de ahora: no «sobra» ni «falta» (QA total, S15).
  // Lo que faltaba o sobraba al contar, con su nota, sí se dice.
  if (a.cambioDespues) return [...(a.alContar ? [`al contar ${a.alContar < 0 ? "faltaban" : "sobraban"} ${pesos(Math.abs(a.alContar))}${a.nota ? ` (${a.nota})` : ""}`] : []), "hubo movimientos después de contar"];
  return [a.diferencia === 0 ? "contada, coincide" : `${diferencia(a.diferencia)}${a.nota ? ` (${a.nota})` : ""}`];
}

function detalle(l: CierreLocal): string {
  const medios = l.medios.filter((m) => m.id === EFECTIVO || l.porMedio[m.id] > 0).map((m) => `${m.nombre} ${pesos(l.porMedio[m.id])}`);
  const salio = (que: string, total: number, efectivo: number) =>
    `${que} ${pesos(total)}, ${efectivo === total ? "todo" : efectivo === 0 ? "nada" : pesos(efectivo)} en efectivo`;
  const gastos = l.gastos === 0 ? "Sin gastos" : salio("Gastos", l.gastos, l.gastosEfectivo);
  return [medios.join(", "), gastos, ...(l.sueldos > 0 ? [salio("Sueldos", l.sueldos, l.sueldosEfectivo)] : [])].join(". ");
}

/**
 * Hoy contra el mismo día de la semana pasada a la misma hora, la caja de cada
 * local y lo pendiente. `recontactar`: los avisos del seguimiento abiertos.
 */
export function numerosDelResumen(r: Resumen, ahora: number, recontactar: number, c: Cierre): NumerosDelResumen {
  const contra = `el ${diaSemana(ahora - 7 * DIA)} pasado`;
  const v = variacion(r.total, r.totalAntes);
  const sale = inicioDelDia(ahora) + HORA_REPORTE * MINUTO;
  return {
    total: r.total,
    autos: r.autos,
    comparacion: v === null ? `sin datos del ${contra.slice(3)}` : v === "igual" ? `igual que ${contra}` : `${v} vs ${contra}`,
    contra,
    cobrado: c.cobrado,
    porCobrar: c.porCobrar,
    locales: r.locales.map((l) => {
      const caja = c.locales.find((x) => x.local === l.local) as CierreLocal;
      return {
        local: l.local, total: l.total, autos: l.autos, variacion: variacion(l.total, l.totalAntes),
        enCaja: caja.enCaja, caja: estadoCaja(caja), detalle: raro(caja) ? detalle(caja) : null,
      };
    }),
    conjuntos: c.conjuntos,
    sueldos: c.sueldos,
    recontactar,
    sale,
    salio: ahora >= sale,
  };
}
