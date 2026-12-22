import { pesos } from "../formato";
import { nombreLocal, nombreMedio } from "../negocio";
import { leerPesos } from "../pesos";
import type { Estado, LocalDelGasto, LocalId, MedioId } from "../tipos";
import { cajaDelLocal } from "./movimientos";

/**
 * La nota de una línea de la hoja de gasto (S23): si sale de la caja y, en
 * efectivo, cuánto queda. Al corregir (`editando`), lo que ese gasto ya había
 * sacado de la caja vuelve antes de restar el monto nuevo.
 */
export function efectoDelGasto(
  e: Estado,
  local: LocalId,
  datos: { local: LocalDelGasto; monto: string; medio: MedioId },
  editando: string | null,
): string {
  if (datos.local === "ambos") return "Gasto conjunto: no sale de ninguna caja. Va a Finanzas → Los dos.";
  if (datos.medio !== "efectivo") return `Pagado con ${nombreMedio(datos.medio).toLowerCase()}: no sale de la caja.`;
  const lectura = leerPesos(datos.monto);
  if (!lectura.ok || lectura.pesos === 0) return `Sale de la caja de ${nombreLocal(e, local)}.`;
  const antes = e.gastos.find((g) => g.id === editando);
  const yaSalio = antes && antes.local === local && antes.medio === "efectivo" ? antes.monto : 0;
  return `Sale de la caja: quedan ${pesos(cajaDelLocal(e, local).enCaja + yaSalio - lectura.pesos)} en efectivo.`;
}
