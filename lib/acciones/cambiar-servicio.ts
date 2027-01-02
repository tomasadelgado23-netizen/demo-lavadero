/*
 * Reunión en Alvear: «lo coloqué en detailing y lo quiero pasar a lavado
 * normal». Corregir el servicio y los adicionales de un auto cargado. El
 * importe se vuelve a calcular con los precios de hoy del local y el mismo
 * descuento que tuvo al cargarlo. Si cruza entre Detailing y el lavado, pasa al
 * tablero que corresponde: a Detailing entra si hay lugar; al lavado, queda en la cola.
 */
import { NO_CORRESPONDE } from "../comandos";
import { SERVICIO_DETAILING, hacerLugarDetailing } from "../detailing";
import { estadoDe, hacerLugar } from "../lugares";
import { pesos } from "../formato";
import { ERROR_SALIDA, leerSalida } from "../salida";
import { adicionalDe, nombreLocal, nombreTrabajo, precioCon, servicioDe } from "../negocio";
import type { Catalogo, Estado, ExtraId, Lavado, ServicioId } from "../tipos";
import { PRIMERO_DESHACER_COBRO } from "./anular";

export type ResultadoCambioServicio = { ok: true; estado: Estado } | { ok: false; errores: { lavado?: string; servicio?: string; extras?: string; salida?: string } };
/**
 * Al pasar de Detailing al lavado, la hora de retiro (prueba profunda, DEF-B2): como en la carga. Que sea obligatoria lo mira `admitir`.
 * `colaManual`: cae en la cola hasta que se toque «Lavar»; los comandos de antes no lo traen y entra solo si hay lugar.
 */
export type SalidaDelCambio = { salida?: string; esperaEnLocal?: boolean; colaManual?: boolean };

export const VOLVER_ANTES = "Volvelo a una etapa anterior primero.";

/**
 * El descuento (en %) que tuvo al cargarlo: no se guarda aparte, sale del
 * importe y del precio de lista de lo que se cargó. Si el precio de lista
 * cambió desde la carga y ya no cierra, se toma sin descuento. Con un
 * precio escrito a mano se mira el que había calculado la app (cola-y-carga, S4).
 */
export function porcentajeDeLaCarga(catalogo: Catalogo, l: Lavado): number | null {
  const lista = precioCon(catalogo, l.servicio, l.extras, null);
  const importe = l.precioCalculado ?? l.importe;
  if (lista <= 0 || importe >= lista) return null;
  const porcentaje = Math.round((1 - importe / lista) * 100);
  return precioCon(catalogo, l.servicio, l.extras, porcentaje) === importe ? porcentaje : null;
}

/** Lavando o Detailing, para saber si el cambio lo pasa al otro tablero. */
const esDetailing = (servicio: ServicioId) => servicio === SERVICIO_DETAILING;

export function cambiarServicio(e: Estado, lavadoId: string, servicio: ServicioId, extras: ExtraId[], hora: SalidaDelCambio = {}): ResultadoCambioServicio {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado) return { ok: false, errores: { lavado: NO_CORRESPONDE } };
  if (lavado.cobro) return { ok: false, errores: { lavado: PRIMERO_DESHACER_COBRO } };
  const { local } = lavado;
  const { catalogo } = e.locales[local];
  // Lo que el auto ya tiene se puede dejar aunque no se ofrezca más (QA 31/12, S5). Solo afloja un rechazo: lo aceptado se reaplica igual.
  const vale = (x: { activo: boolean } | undefined, yaLoTiene: boolean) => x !== undefined && (x.activo || yaLoTiene);
  if (!vale(servicioDe(catalogo, servicio), servicio === lavado.servicio)) return { ok: false, errores: { servicio: `Ese servicio no se ofrece en ${nombreLocal(e, local)}.` } };
  if (extras.some((x) => !vale(adicionalDe(catalogo, x), lavado.extras.includes(x)))) return { ok: false, errores: { extras: `Ese adicional no se ofrece en ${nombreLocal(e, local)}.` } };
  const cruza = esDetailing(servicio) !== Boolean(lavado.detailing);
  if (cruza && estadoDe(lavado) === "listo") return { ok: false, errores: { lavado: VOLVER_ANTES } };
  const salida = leerSalida(hora.salida ?? "", e.ahora);
  if (Number.isNaN(salida)) return { ok: false, errores: { salida: ERROR_SALIDA } };
  if (servicio === lavado.servicio && extras.length === lavado.extras.length && extras.every((x) => lavado.extras.includes(x))) {
    return { ok: true, estado: e };
  }

  // `entro` (cuándo llegó) no cambia: el que venía de Detailing llegó cuando se cargó.
  const cambiado: Lavado = {
    ...lavado, servicio, extras, importe: precioCon(catalogo, servicio, extras, porcentajeDeLaCarga(catalogo, lavado)),
    ...(salida !== null ? { salida } : {}),
    ...(hora.esperaEnLocal === true ? { esperaEnLocal: true as const } : {}),
  };
  delete cambiado.precioCalculado;
  // La duración elegida al cargar era de ese trabajo: con otro servicio vuelve a valer el promedio. La hora de retiro queda.
  if (servicio !== lavado.servicio) delete cambiado.duracion;
  if (cruza) {
    // Pasa a la fila del otro tablero; sin `colaManual` entra solo si hay lugar, como cualquiera que espera.
    delete cambiado.secado;
    delete cambiado.empezo;
    delete cambiado.detailing;
    delete cambiado.colaManual;
    cambiado.esperando = true;
    if (esDetailing(servicio)) cambiado.detailing = true;
    else if (hora.colaManual === true) cambiado.colaManual = true;
  }
  const movido = { ...e, lavados: e.lavados.map((l) => (l.id === lavadoId ? cambiado : l)) };
  // El lugar que dejó lo ocupa el que esperaba; y él entra si hay lugar donde va y entra solo.
  return { ok: true, estado: cruza ? hacerLugar(hacerLugarDetailing(movido, local), local) : movido };
}

/** La confirmación: «AB123CD: ahora Tradicional + motor, $50.000. Pasó a Lavando.» Dice adónde fue solo si cambió de tablero. */
export function textoCambioServicio(antes: Estado, despues: Estado, lavadoId: string): string {
  const era = antes.lavados.find((l) => l.id === lavadoId);
  const es = despues.lavados.find((l) => l.id === lavadoId);
  if (!era || !es) return "";
  const trabajo = nombreTrabajo(despues.locales[es.local].catalogo, es.servicio, es.extras);
  const tablero = es.detailing ? "Detailing" : "Lavando";
  const donde = Boolean(era.detailing) === Boolean(es.detailing) ? "" : es.esperando ? (es.detailing ? " Quedó esperando en Detailing." : " Quedó en espera.") : ` Pasó a ${tablero}.`;
  return `${es.patente}: ahora ${trabajo}, ${pesos(es.importe)}.${donde}`;
}
