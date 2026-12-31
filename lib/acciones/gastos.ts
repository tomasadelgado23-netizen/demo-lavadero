import { tipoDeGasto } from "../consultas/caja";
import { leerPesos } from "../pesos";
import type { CategoriaId, Estado, LocalDelGasto, MedioId, TipoGasto } from "../tipos";

/** `tipo`: del día o costo fijo (S8). Al cargar, sin tipo es del día; al corregir, sin tipo queda el que tenía. */
export type DatosGasto = { local: LocalDelGasto; concepto: string; monto: string; medio: MedioId; categoria: CategoriaId; tipo?: TipoGasto };
type ErroresGasto = Partial<Record<"concepto" | "monto", string>>;
export type ResultadoGasto = { ok: true; estado: Estado } | { ok: false; errores: ErroresGasto };

/** Vale también para un sueldo. */
export const MONTO_EN_CERO = "Poné el monto en pesos, por ejemplo 12.500.";

/** La misma validación para cargar y para editar: un gasto no entra distinto por un lado que por otro. */
function leerGasto(datos: DatosGasto): { ok: true; concepto: string; monto: number } | { ok: false; errores: ErroresGasto } {
  const concepto = datos.concepto.trim();
  const lectura = leerPesos(datos.monto);
  const errores: ErroresGasto = {};
  if (concepto === "") errores.concepto = "Escribí en qué se gastó.";
  if (!lectura.ok) errores.monto = lectura.error;
  else if (lectura.pesos === 0) errores.monto = MONTO_EN_CERO;
  if (!lectura.ok || Object.keys(errores).length > 0) return { ok: false, errores };
  return { ok: true, concepto, monto: lectura.pesos };
}

/** Un gasto del día, como lo escriba el encargado: "$ 12.500". `origen`: el id del comando, que pasa a ser el del gasto. */
export function cargarGasto(e: Estado, datos: DatosGasto, origen?: string): ResultadoGasto {
  const leido = leerGasto(datos);
  if (!leido.ok) return leido;
  const { local, medio, categoria, tipo = "diario" } = datos;
  const gasto = { id: origen ?? `g${e.secuencia}`, local, concepto: leido.concepto, monto: leido.monto, medio, categoria, tipo, hora: e.ahora };
  return { ok: true, estado: { ...e, secuencia: e.secuencia + 1, gastos: [...e.gastos, gasto] } };
}

/** Corrige un gasto cargado. Queda el mismo gasto, con su hora: se arregla el dato, no se carga otro. */
export function editarGasto(e: Estado, gastoId: string, datos: DatosGasto): ResultadoGasto {
  const leido = leerGasto(datos);
  if (!leido.ok) return leido;
  const { local, medio, categoria } = datos;
  const gastos = e.gastos.map((g) =>
    g.id === gastoId ? { ...g, local, concepto: leido.concepto, monto: leido.monto, medio, categoria, tipo: datos.tipo ?? tipoDeGasto(g) } : g,
  );
  return { ok: true, estado: { ...e, gastos } };
}

/** Un gasto cargado por error se saca: la caja queda como si nunca se hubiera cargado. */
export const anularGasto = (e: Estado, gastoId: string): Estado => ({ ...e, gastos: e.gastos.filter((g) => g.id !== gastoId) });
