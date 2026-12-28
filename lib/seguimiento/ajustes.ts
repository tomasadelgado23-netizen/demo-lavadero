import { cambiarLocal, completarCon, delLocal } from "../cambios";
import { DIA, recortar } from "../formato";
import type { AjustesSeguimiento, Estado, Lavado, LocalId } from "../tipos";

export type Resultado = { recontactados: number; volvieron: number; facturado: number };

/**
 * De los que este local recontactó (recordatorio o recontacto) en los últimos
 * 30 días: cuántos volvieron a este local y lo que facturaron ahí después.
 */
export function resultadoDelMes(e: Estado, local: LocalId): Resultado {
  const primero = new Map<string, number>();
  for (const c of delLocal(e, local).contactos) {
    if ((c.tipo === "recordatorio" || c.tipo === "recontacto") && e.ahora - c.hora <= 30 * DIA && c.hora < (primero.get(c.clienteId) ?? Infinity)) {
      primero.set(c.clienteId, c.hora);
    }
  }
  const despues = (l: Lavado) => l.local === local && l.entro > (primero.get(l.clienteId) ?? Infinity);
  return {
    recontactados: primero.size,
    volvieron: new Set(e.lavados.filter(despues).map((l) => l.clienteId)).size,
    facturado: e.lavados.filter((l) => despues(l) && l.listo !== null).reduce((t, l) => t + l.importe, 0),
  };
}

export type DatosSeguimiento = Record<"diasPrimeraVez" | "diasRecontactar" | "diasPerdido" | "diasEntreMensajes" | "textoRecordatorio" | "textoPromo", string> & {
  automatico: boolean;
};
export type ErroresSeguimiento = Partial<Record<keyof DatosSeguimiento, string>>;

const RANGOS = {
  diasPrimeraVez: [1, 365],
  diasRecontactar: [1, 180],
  diasPerdido: [30, 730],
  diasEntreMensajes: [1, 60],
} as const;

/** Lo guardado, como se escribe en Ajustes. */
export const datosDelSeguimiento = (s: AjustesSeguimiento): DatosSeguimiento => ({
  diasPrimeraVez: String(s.diasPrimeraVez),
  diasRecontactar: String(s.diasRecontactar),
  diasPerdido: String(s.diasPerdido),
  diasEntreMensajes: String(s.diasEntreMensajes),
  automatico: s.automatico,
  textoRecordatorio: s.textoRecordatorio,
  textoPromo: s.textoPromo,
});

/** Los plazos son días enteros dentro de su rango; los textos no quedan vacíos. Trae solo lo que cambió (S21). */
export function editarSeguimiento(
  e: Estado,
  local: LocalId,
  cambio: Partial<DatosSeguimiento>,
): { ok: true; estado: Estado } | { ok: false; errores: ErroresSeguimiento } {
  const datos = completarCon(datosDelSeguimiento(delLocal(e, local).seguimiento), cambio);
  if (!datos) return { ok: true, estado: e };
  const errores: ErroresSeguimiento = {};
  const dias = {} as Record<keyof typeof RANGOS, number>;
  for (const campo of Object.keys(RANGOS) as (keyof typeof RANGOS)[]) {
    const [min, max] = RANGOS[campo];
    const texto = datos[campo].trim();
    const n = Number(texto);
    if (!/^\d+$/.test(texto) || n < min || n > max) errores[campo] = `Días enteros, de ${min} a ${max}.`;
    else dias[campo] = n;
  }
  const textoRecordatorio = recortar(datos.textoRecordatorio.trim(), 500);
  const textoPromo = recortar(datos.textoPromo.trim(), 500);
  if (textoRecordatorio === "") errores.textoRecordatorio = "Escribí el mensaje.";
  if (textoPromo === "") errores.textoPromo = "Escribí el mensaje.";
  if (Object.keys(errores).length > 0) return { ok: false, errores };
  const seguimiento: AjustesSeguimiento = { ...dias, automatico: datos.automatico, textoRecordatorio, textoPromo };
  return { ok: true, estado: cambiarLocal(e, local, { seguimiento }) };
}
