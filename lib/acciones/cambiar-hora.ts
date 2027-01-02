import { NO_CORRESPONDE } from "../comandos";
import { ERROR_HORA_OBLIGATORIA } from "../estimacion";
import { hora } from "../formato";
import { ERROR_SALIDA, leerSalida } from "../salida";
import type { Estado, Lavado } from "../tipos";

export type ResultadoCambioHora = { ok: true; estado: Estado } | { ok: false; errores: { lavado?: string; salida?: string } };

/** Los que tienen hora de retiro para cambiar: los de lavado que siguen adentro. */
export const conHoraDeRetiro = (l: Lavado) => !l.detailing && l.listo === null;

/**
 * «Que la hora también sea editable» (Tomás): otra hora de retiro para un auto ya
 * cargado. Es de hoy, también para uno que quedó en espera de ayer. Una hora ya
 * pasada la frena solo el formulario: con otro reloj o sin internet se perdería.
 */
export function cambiarHora(e: Estado, lavadoId: string, texto: string, esperaEnLocal = false): ResultadoCambioHora {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado || !conHoraDeRetiro(lavado)) return { ok: false, errores: { lavado: NO_CORRESPONDE } };
  const salida = leerSalida(texto, e.ahora);
  if (salida === null) return { ok: false, errores: { salida: ERROR_HORA_OBLIGATORIA } };
  if (Number.isNaN(salida)) return { ok: false, errores: { salida: ERROR_SALIDA } };
  if (salida === lavado.salida && esperaEnLocal === Boolean(lavado.esperaEnLocal)) return { ok: true, estado: e };
  const cambiado: Lavado = { ...lavado, salida };
  if (esperaEnLocal) cambiado.esperaEnLocal = true;
  else delete cambiado.esperaEnLocal;
  return { ok: true, estado: { ...e, lavados: e.lavados.map((l) => (l.id === lavadoId ? cambiado : l)) } };
}

/** La confirmación: «AB123CD: ahora sale 18:00.» */
export function textoCambioHora(despues: Estado, lavadoId: string): string {
  const l = despues.lavados.find((x) => x.id === lavadoId);
  return l?.salida === undefined ? "" : `${l.patente}: ahora sale ${hora(l.salida)}.`;
}
