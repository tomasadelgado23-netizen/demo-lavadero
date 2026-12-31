import { cierreDelDia, porCobrarDe } from "./consultas/caja";
import { resumenDelDia } from "./consultas/resumen";
import type { MontoCuenta } from "./cuentas";
import { fechaLarga, hora, pesos } from "./formato";
import { nombreLocal } from "./negocio";
import type { Estado, LocalId, MedioId } from "./tipos";

export type HojaDeCaja = {
  negocio: string;
  local: string;
  fecha: string;
  hora: string;
  /** Autos terminados hoy en el local. */
  autos: number;
  /** Los cuatro medios; la transferencia, con sus cuentas (S7). */
  ingresos: { id: MedioId; nombre: string; monto: number; cuentas: MontoCuenta[] }[];
  cobrado: number;
  /** Lo que se debe ahora (prueba profunda, DEF-B4), también de otros días: lo mismo que «Falta cobrar» en Caja. */
  faltaCobrar: { autos: number; total: number };
  gastosDelDia: number;
  costosFijos: number;
  sueldos: number;
  /** El efectivo que tiene que haber en la caja. */
  esperado: number;
  /** `null` si no se contó o hay que volver a contar (QA total, S15): en la hoja queda el lugar para escribirlo. */
  contado: number | null;
  diferencia: number | null;
  nota: string | null;
};

/** La hoja diaria de la caja de un local para imprimir y archivar (S9): los mismos números que Caja. */
export function hojaDeCaja(e: Estado, local: LocalId): HojaDeCaja {
  const c = cierreDelDia(e).locales.find((l) => l.local === local) ?? cierreDelDia(e).locales[0];
  const conteo = c.arqueo?.cambioDespues ? null : c.arqueo;
  return {
    negocio: e.negocio,
    local: nombreLocal(e, local),
    fecha: fechaLarga(e.ahora),
    hora: hora(e.ahora),
    autos: resumenDelDia(e).locales.find((l) => l.local === local)?.autos ?? 0,
    ingresos: c.medios.map((m) => ({ ...m, monto: c.porMedio[m.id], cuentas: m.id === "transferencia" ? c.porCuenta : [] })),
    cobrado: c.cobrado,
    faltaCobrar: porCobrarDe(e, local),
    gastosDelDia: c.porTipo.diario,
    costosFijos: c.porTipo.fijo,
    sueldos: c.sueldos,
    esperado: c.enCaja,
    contado: conteo?.contado ?? null,
    diferencia: conteo?.diferencia ?? null,
    // Si hay que volver a contar, el faltante de aquel conteo no se pierde: queda en la nota.
    nota: conteo ? conteo.nota : c.arqueo?.alContar ? `Al contar ${c.arqueo.alContar < 0 ? "faltaban" : "sobraban"} ${pesos(Math.abs(c.arqueo.alContar))}${c.arqueo.nota ? `: ${c.arqueo.nota}` : ""}` : null,
  };
}
