import { cierreDelDia, porCobrarDe } from "./consultas/caja";
import { resumenDelDia } from "./consultas/resumen";
import type { MontoCuenta } from "./cuentas";
import { fechaLarga, hora } from "./formato";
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
  /** Terminados hoy sin cobrar (prueba profunda, DEF-B4): así los autos lavados y lo cobrado cuadran en el papel. */
  faltaCobrar: { autos: number; total: number };
  gastosDelDia: number;
  costosFijos: number;
  /** El efectivo que tiene que haber en la caja. */
  esperado: number;
  /** `null` si todavía no se contó: en la hoja queda el lugar para escribirlo. */
  contado: number | null;
  diferencia: number | null;
  nota: string | null;
};

/** La hoja diaria de la caja de un local para imprimir y archivar (S9): los mismos números que Caja. */
export function hojaDeCaja(e: Estado, local: LocalId): HojaDeCaja {
  const c = cierreDelDia(e).locales.find((l) => l.local === local) ?? cierreDelDia(e).locales[0];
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
    esperado: c.enCaja,
    contado: c.arqueo?.contado ?? null,
    diferencia: c.arqueo?.diferencia ?? null,
    nota: c.arqueo?.nota ?? null,
  };
}
