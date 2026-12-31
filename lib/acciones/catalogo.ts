import { cambiarLocal, completarCon, delLocal } from "../cambios";
import { SERVICIO_DETAILING } from "../detailing";
import { adicionalDe, esDeArranque, nombreLocal, servicioDe } from "../negocio";
import { leerPrecio } from "../pesos";
import type { Estado, ExtraId, LocalId, Servicio, ServicioId } from "../tipos";

/** `minutos`: cuánto tarda el lavado. Falta en los comandos de antes: no lo cambian. */
export type DatosServicio = { nombre: string; descripcion: string; precio: string; minutos?: string };
export type DatosAdicional = { nombre: string; precio: string };
type ErroresCatalogo = { nombre?: string; precio?: string; minutos?: string; oferta?: string };
export type ResultadoCatalogo = { ok: true; estado: Estado } | { ok: false; errores: ErroresCatalogo };

/** Más largo no entra en la tarjeta de Cargar auto. */
export const MAX_NOMBRE_CATALOGO = 30;

/**
 * Los minutos de lavado de un servicio. Vacío (`null`) vale solo en los que crea
 * el dueño: vuelven a los de sin dato. El detailing no lleva: no entra en la estimación.
 */
function leerMinutos(texto: string, servicio: ServicioId | null): { ok: true; minutos: number | null } | { ok: false; error: string } {
  if (servicio === SERVICIO_DETAILING) return { ok: false, error: "El detailing no lleva minutos de lavado." };
  const t = texto.trim();
  if (t === "" && (servicio === null || !esDeArranque(servicio))) return { ok: true, minutos: null };
  const minutos = /^\d+$/.test(t) ? Number(t) : NaN;
  if (!(minutos >= 1 && minutos <= 480)) return { ok: false, error: "Poné cuántos minutos tarda el lavado, de 1 a 480." };
  return { ok: true, minutos };
}

/** Para comparar nombres: sin acentos, mayúsculas ni espacios de más. */
const comparable = (texto: string) =>
  texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

type Tipo = "servicios" | "extras";
const PALABRA: Record<Tipo, string> = { servicios: "servicio", extras: "adicional" };

/**
 * Nombre y precio de un servicio o adicional de un local. El nombre no se repite
 * en ese local, tampoco con uno que no se ofrece; `propio` es el que se edita.
 */
function leerItem(
  e: Estado,
  tipo: Tipo,
  local: LocalId,
  datos: { nombre: string; precio: string },
  propio: string | null,
): { ok: true; nombre: string; precio: number } | { ok: false; errores: ErroresCatalogo } {
  const { catalogo } = delLocal(e, local);
  const nombre = datos.nombre.trim().replace(/\s+/g, " ");
  const palabra = PALABRA[tipo];
  const errores: ErroresCatalogo = {};
  const igual = catalogo[tipo].find((x) => x.id !== propio && comparable(x.nombre) === comparable(nombre));
  if (nombre === "") errores.nombre = `Poné el nombre del ${palabra}.`;
  else if (nombre.length > MAX_NOMBRE_CATALOGO) errores.nombre = `El nombre tiene hasta ${MAX_NOMBRE_CATALOGO} letras.`;
  else if (igual) {
    errores.nombre = `Ya hay un ${palabra} «${igual.nombre}» en ${nombreLocal(e, local)}` +
      (igual.activo ? "." : ", que no se ofrece: tocá «Volver a ofrecer».");
  }
  const leido = leerPrecio(datos.precio);
  if (!leido.ok) errores.precio = leido.error;
  if (!leido.ok || Object.keys(errores).length > 0) return { ok: false, errores };
  return { ok: true, nombre, precio: leido.pesos };
}

/** Lo de `leerItem` más los minutos, con todos los errores juntos. `minutos` sin dato: el comando no los trae. */
function leerServicio(
  e: Estado,
  local: LocalId,
  datos: DatosServicio,
  propio: ServicioId | null,
): { ok: true; nombre: string; precio: number; minutos?: number | null } | { ok: false; errores: ErroresCatalogo } {
  const leido = leerItem(e, "servicios", local, datos, propio);
  if (datos.minutos === undefined) return leido;
  const tiempo = leerMinutos(datos.minutos, propio);
  if (!tiempo.ok) return { ok: false, errores: { ...(leido.ok ? {} : leido.errores), minutos: tiempo.error } };
  return leido.ok ? { ...leido, minutos: tiempo.minutos } : leido;
}

/** El servicio con los minutos leídos: sin dato queda como estaba; `null` los saca. */
function conMinutos(s: Servicio, minutos: number | null | undefined): Servicio {
  if (minutos === undefined) return s;
  const resto = { ...s };
  delete resto.minutos;
  return minutos === null ? resto : { ...resto, minutos };
}

const noEsta = (e: Estado, tipo: Tipo, local: LocalId): ResultadoCatalogo => ({
  ok: false,
  errores: { nombre: `Ese ${PALABRA[tipo]} no está en ${nombreLocal(e, local)}.` },
});

const descripcionDe = (texto: string) => texto.trim().slice(0, 120);

/** Un servicio nuevo, solo en el local donde estás (S37). Se ofrece desde ya, al final de la lista. `origen`: el id del comando, que pasa a ser el suyo. */
export function crearServicio(e: Estado, local: LocalId, datos: DatosServicio, origen?: string): ResultadoCatalogo {
  const { catalogo } = delLocal(e, local);
  const leido = leerServicio(e, local, datos, null);
  if (!leido.ok) return leido;
  const servicio = conMinutos(
    { id: origen ?? `s${e.secuencia}`, nombre: leido.nombre, descripcion: descripcionDe(datos.descripcion), precio: leido.precio, activo: true },
    leido.minutos,
  );
  const estado = cambiarLocal({ ...e, secuencia: e.secuencia + 1 }, local, { catalogo: { ...catalogo, servicios: [...catalogo.servicios, servicio] } });
  return { ok: true, estado };
}

/**
 * El dueño cambia nombre, descripción, precio y minutos de lavado en un local; el otro queda como
 * estaba. Vale para lo que se cargue después: cada lavado ya guardó su importe
 * (el historial lo nombra como se llama hoy). Trae solo lo que cambió (S21).
 */
export function editarServicio(e: Estado, local: LocalId, servicio: ServicioId, cambio: Partial<DatosServicio>): ResultadoCatalogo {
  const { catalogo } = delLocal(e, local);
  const actual = servicioDe(catalogo, servicio);
  if (!actual) return noEsta(e, "servicios", local);
  // Los minutos no se completan: si el comando no los trae, no se tocan (ni se guardan los de arranque).
  const datos = completarCon<DatosServicio>({ nombre: actual.nombre, descripcion: actual.descripcion, precio: String(actual.precio) }, cambio);
  if (!datos) return { ok: true, estado: e };
  const leido = leerServicio(e, local, datos, servicio);
  if (!leido.ok) return leido;
  const servicios = catalogo.servicios.map((s) =>
    s.id === servicio ? conMinutos({ ...s, nombre: leido.nombre, descripcion: descripcionDe(datos.descripcion), precio: leido.precio }, leido.minutos) : s,
  );
  return { ok: true, estado: cambiarLocal(e, local, { catalogo: { ...catalogo, servicios } }) };
}

/** Deja de ofrecerse (o vuelve). No se borra: lo ya lavado lo sigue nombrando. Un local no se queda sin servicios. */
export function ofrecerServicio(e: Estado, local: LocalId, servicio: ServicioId, ofrecer: boolean): ResultadoCatalogo {
  const { catalogo } = delLocal(e, local);
  const actual = servicioDe(catalogo, servicio);
  if (!actual) return noEsta(e, "servicios", local);
  const otrosActivos = catalogo.servicios.filter((s) => s.activo && s.id !== servicio).length;
  if (!ofrecer && actual.activo && otrosActivos === 0) {
    return { ok: false, errores: { oferta: `Tiene que quedar al menos un servicio para ofrecer en ${nombreLocal(e, local)}.` } };
  }
  const servicios = catalogo.servicios.map((s) => (s.id === servicio ? { ...s, activo: ofrecer } : s));
  return { ok: true, estado: cambiarLocal(e, local, { catalogo: { ...catalogo, servicios } }) };
}

/** Un adicional nuevo, solo en el local donde estás. `origen`: el id del comando, que pasa a ser el suyo. */
export function crearAdicional(e: Estado, local: LocalId, datos: DatosAdicional, origen?: string): ResultadoCatalogo {
  const { catalogo } = delLocal(e, local);
  const leido = leerItem(e, "extras", local, datos, null);
  if (!leido.ok) return leido;
  const adicional = { id: origen ?? `x${e.secuencia}`, nombre: leido.nombre, precio: leido.precio, activo: true };
  const estado = cambiarLocal({ ...e, secuencia: e.secuencia + 1 }, local, { catalogo: { ...catalogo, extras: [...catalogo.extras, adicional] } });
  return { ok: true, estado };
}

export function editarAdicional(e: Estado, local: LocalId, extra: ExtraId, cambio: Partial<DatosAdicional>): ResultadoCatalogo {
  const { catalogo } = delLocal(e, local);
  const actual = adicionalDe(catalogo, extra);
  if (!actual) return noEsta(e, "extras", local);
  const datos = completarCon({ nombre: actual.nombre, precio: String(actual.precio) }, cambio);
  if (!datos) return { ok: true, estado: e };
  const leido = leerItem(e, "extras", local, datos, extra);
  if (!leido.ok) return leido;
  const extras = catalogo.extras.map((x) => (x.id === extra ? { ...x, nombre: leido.nombre, precio: leido.precio } : x));
  return { ok: true, estado: cambiarLocal(e, local, { catalogo: { ...catalogo, extras } }) };
}

/** Los adicionales son opcionales: pueden quedar todos sin ofrecer. */
export function ofrecerAdicional(e: Estado, local: LocalId, extra: ExtraId, ofrecer: boolean): ResultadoCatalogo {
  const { catalogo } = delLocal(e, local);
  if (!adicionalDe(catalogo, extra)) return noEsta(e, "extras", local);
  const extras = catalogo.extras.map((x) => (x.id === extra ? { ...x, activo: ofrecer } : x));
  return { ok: true, estado: cambiarLocal(e, local, { catalogo: { ...catalogo, extras } }) };
}

/**
 * Lo pone después de otro, o primero (`null`): es el orden en que se ofrecen al
 * cargar. Va el vecino y no la posición: si otro equipo agregó uno, cae igual al lado.
 */
function mover(e: Estado, tipo: Tipo, local: LocalId, id: string, despuesDe: string | null): ResultadoCatalogo {
  const { catalogo } = delLocal(e, local);
  const lista: { id: string }[] = catalogo[tipo];
  const actual = lista.find((x) => x.id === id);
  const resto = lista.filter((x) => x.id !== id);
  const previo = despuesDe === null ? -1 : resto.findIndex((x) => x.id === despuesDe);
  if (!actual || (despuesDe !== null && previo < 0)) return noEsta(e, tipo, local);
  return { ok: true, estado: cambiarLocal(e, local, { catalogo: { ...catalogo, [tipo]: [...resto.slice(0, previo + 1), actual, ...resto.slice(previo + 1)] } }) };
}
export const moverServicio = (e: Estado, local: LocalId, servicio: ServicioId, despuesDe: ServicioId | null) => mover(e, "servicios", local, servicio, despuesDe);
export const moverAdicional = (e: Estado, local: LocalId, extra: ExtraId, despuesDe: ExtraId | null) => mover(e, "extras", local, extra, despuesDe);
