import { sinEspaciosDeMas } from "../consultas/sueldos";
import { leerPesos } from "../pesos";
import type { Estado, LocalId, PagoSueldo, Sueldo } from "../tipos";
import { MONTO_EN_CERO } from "./gastos";

export type DatosSueldo = { empleado: string; pago: PagoSueldo; monto: string; detalle?: string; medio: Sueldo["medio"] };
type ErroresSueldo = Partial<Record<"empleado" | "monto", string>>;
export type ResultadoSueldo = { ok: true; estado: Estado } | { ok: false; errores: ErroresSueldo };

/** Lo que se guarda en el gasto, igual al pagar y al corregir. El monto, con las reglas de los gastos. */
function leerSueldo(d: DatosSueldo) {
  const empleado = sinEspaciosDeMas(d.empleado);
  const detalle = sinEspaciosDeMas(d.detalle ?? "");
  const lectura = leerPesos(d.monto);
  const errores: ErroresSueldo = {};
  if (empleado === "") errores.empleado = "Poné a quién le pagás.";
  if (!lectura.ok) errores.monto = lectura.error;
  else if (lectura.pesos === 0) errores.monto = MONTO_EN_CERO;
  if (!lectura.ok || Object.keys(errores).length > 0) return { ok: false as const, errores };
  // `concepto` y `categoria` son lo que ve un equipo con la versión anterior, que lo cuenta como un gasto más.
  const sueldo: Omit<Sueldo, "id" | "local" | "hora"> = {
    concepto: `Sueldo de ${empleado}`, monto: lectura.pesos, medio: d.medio, categoria: "personal", tipo: "diario",
    sueldo: { empleado, pago: d.pago, ...(detalle ? { detalle } : {}) },
  };
  return { ok: true as const, sueldo };
}

/** Pagar un sueldo (S1): va en `gastos` con su marca. `origen`: el id del comando, que pasa a ser el suyo. */
export function pagarSueldo(e: Estado, datos: DatosSueldo & { local: LocalId }, origen: string): ResultadoSueldo {
  const leido = leerSueldo(datos);
  if (!leido.ok) return leido;
  const nuevo: Sueldo = { id: origen, local: datos.local, ...leido.sueldo, hora: e.ahora };
  return { ok: true, estado: { ...e, secuencia: e.secuencia + 1, gastos: [...e.gastos, nuevo] } };
}

/** Corrige un sueldo (S5): queda el mismo, con su hora y su local. Se anula con `anularGasto`. */
export function editarSueldo(e: Estado, sueldoId: string, datos: DatosSueldo): ResultadoSueldo {
  const leido = leerSueldo(datos);
  if (!leido.ok) return leido;
  if (!e.gastos.some((g) => g.id === sueldoId && g.sueldo)) return { ok: true, estado: e };
  return { ok: true, estado: { ...e, gastos: e.gastos.map((g) => (g.id === sueldoId ? { ...g, ...leido.sueldo } : g)) } };
}

/** Lo que entra en los campos de la hoja. */
export const MAX_SUELDO = 60;

/** Qué sueldo NUEVO no entra. Solo en `admitir`. */
export function sueldoInvalido(d: DatosSueldo): string | null {
  if (sinEspaciosDeMas(d.empleado).length > MAX_SUELDO) return `El empleado puede tener hasta ${MAX_SUELDO} letras.`;
  return sinEspaciosDeMas(d.detalle ?? "").length > MAX_SUELDO ? `El detalle puede tener hasta ${MAX_SUELDO} letras.` : null;
}

/** Un equipo con la versión anterior lo ve como gasto: corregirlo así lo dejaría a medias. Solo en `admitir`. */
export const esSueldoNoGasto = (e: Estado, gastoId: string): string | null =>
  e.gastos.some((g) => g.id === gastoId && g.sueldo) ? "Es un sueldo: recargá la app para corregirlo." : null;
