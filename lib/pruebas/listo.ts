import { marcarListo } from "../acciones";
import { pasarASecado } from "../etapas";
import { estadoDe } from "../lugares";
import type { Estado } from "../tipos";

/**
 * Reunión en Alvear: «es obligatorio secar los autos». Lo que hace el encargado
 * para terminar un auto del lavado que sigue en Lavando: «A secado» y después
 * «Listo», a la misma hora. Al detailing (o al que ya está en Secado) solo «Listo».
 */
export function secarYListo(e: Estado, lavadoId: string, avisar = true, origen?: string): Estado {
  const l = e.lavados.find((x) => x.id === lavadoId);
  const seco = l && !l.detailing && estadoDe(l) === "lavando" ? pasarASecado(e, lavadoId) : e;
  return marcarListo(seco, lavadoId, avisar, origen);
}

/** Un auto terminado antes de la reunión en Alvear: listo desde Lavando, sin pasar por secado (datos viejos guardados). */
export const listoDeAntes = (e: Estado, lavadoId: string): Estado => ({
  ...e,
  lavados: e.lavados.map((l) => (l.id === lavadoId ? { ...l, listo: e.ahora, avisado: false } : l)),
});
