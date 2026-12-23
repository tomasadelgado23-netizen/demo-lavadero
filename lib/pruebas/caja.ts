import { cargarAuto } from "../acciones";
import { cierreDelDia, resumenDelDia } from "../consultas";
import { DIA } from "../formato";
import { reporte } from "../mensajes";
import { MEDIOS } from "../negocio";
import { paraRecontactarEnTotal } from "../seguimiento";
import { crearSemilla } from "../semilla";
import type { Estado, Lavado, LocalId } from "../tipos";
import { secarYListo } from "./listo";

export const HOY = Date.UTC(2026, 11, 8);
export const nuevo = () => crearSemilla(HOY);

/** Un auto cargado y listo en el Local 2, todavía sin cobrar. */
export function listoSinCobrar(e: Estado = nuevo()) {
  const r = cargarAuto(e, { patente: "AB123CD", telefono: "3515551234", servicio: "premium", local: 2, nombre: "Rita Benítez" });
  if (!r.ok) throw new Error("no cargó");
  const lavado = r.estado.lavados.at(-1) as Lavado;
  return { e: secarYListo(r.estado, lavado.id), lavado };
}

/** El resumen de las 21 con los números de ahora, como lo muestra Finanzas. */
export const resumenDeAhora = (e: Estado) => reporte(resumenDelDia(e), e.ahora, paraRecontactarEnTotal(e), cierreDelDia(e), e);

export const deHoy = (e: Estado, hora: number) => hora >= HOY && hora < HOY + DIA;

/** El cierre, sumado a mano desde los lavados y los gastos. */
export function sumarAMano(e: Estado, local: LocalId) {
  const cobrados = e.lavados.filter((l) => l.local === local && l.cobro && deHoy(e, l.cobro.hora));
  const delDia = e.gastos.filter((g) => g.local === local && deHoy(e, g.hora));
  const gastos = delDia.reduce((t, g) => t + g.monto, 0);
  const gastosEfectivo = delDia.filter((g) => g.medio === "efectivo").reduce((t, g) => t + g.monto, 0);
  const porMedio = Object.fromEntries(
    MEDIOS.map((m) => [m, cobrados.filter((l) => l.cobro?.medio === m).reduce((t, l) => t + l.importe, 0)]),
  );
  const porCobrar = e.lavados
    .filter((l) => l.local === local && l.listo !== null && !l.cobro && deHoy(e, l.listo))
    .reduce((t, l) => t + l.importe, 0);
  return { porMedio, gastos, gastosEfectivo, porCobrar };
}
