import { esMedio } from "../negocio";
import type { Estado, MedioId } from "../tipos";

/** El cliente pagó un auto ya terminado. Solo una vez, y con uno de los medios fijos. */
export function cobrar(e: Estado, lavadoId: string, medio: MedioId): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado || lavado.listo === null || lavado.cobro || !esMedio(medio)) return e;
  const cobro = { medio, hora: e.ahora };
  return { ...e, lavados: e.lavados.map((l) => (l.id === lavadoId ? { ...l, cobro } : l)) };
}

/** El encargado tocó el medio equivocado: el auto vuelve a «Falta cobrar». */
export function deshacerCobro(e: Estado, lavadoId: string): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado?.cobro) return e;
  return { ...e, lavados: e.lavados.map((l) => (l.id === lavadoId ? { ...l, cobro: null } : l)) };
}
