import {
  anularGasto,
  arquear,
  avisarPromo,
  cargarAuto,
  cargarGasto,
  cerrarDiaDelSistema,
  cobrar,
  corregirTelefono,
  crearAdicional,
  crearPromo,
  crearServicio,
  deshacerCobro,
  editarAdicional,
  editarAvisoListo,
  editarCupos,
  editarDiasCera,
  editarGasto,
  editarHorario,
  editarNegocio,
  editarServicio,
  editarSueldo,
  mandarMensajeLibre,
  marcarListo,
  nombrarCliente,
  nombrarLocal,
  moverAdicional,
  moverServicio,
  ofrecerAdicional,
  ofrecerPremium,
  ofrecerServicio,
  pagarSueldo,
  pasarALavado,
  pasarASecado,
  pasarAuto,
  recibirPromos,
  terminarPromo,
  type DatosAdicional,
  type DatosArqueo,
  type DatosAuto,
  type CambioHorario,
  type DatosCupos,
  type DatosGasto,
  type DatosServicio,
  type DatosSueldo,
} from "./acciones";
import { altaCliente, type DatosAltaCliente } from "./acciones/alta-cliente";
import { primeroSecar } from "./acciones/listo";
import { esSueldoNoGasto, sueldoInvalido } from "./acciones/sueldos";
import { yaParaRetirar } from "./consultas/lavados";
import { duracionInvalida, editarMinutosSecado, faltaHora, faltaHoraAlCambiar } from "./estimacion";
import { sinLugarParaLavar } from "./lugares";
import { importeInvalido } from "./pesos";
import { anularLavado, volverEtapa } from "./acciones/anular";
import { cambiarHora } from "./acciones/cambiar-hora";
import { cambiarServicio, type SalidaDelCambio } from "./acciones/cambiar-servicio";
import { agregarCuenta, editarCuenta, quitarCuenta, restaurarCuentas } from "./acciones/cuentas";
import { darDeBaja, resolverAviso } from "./bot";
import { aprobarRecordatorio, editarSeguimiento, escribirle, mandarAPerdidos, mandarPromoRecontacto, type DatosSeguimiento } from "./seguimiento";
import type { Estado, ExtraId, LocalId, MedioId, NuevaPromo, ServicioId } from "./tipos";

/*
 * Cada acción del usuario es un comando: un dato que se puede guardar en una
 * cola sin internet, mandar al servidor y volver a aplicar allá con la misma
 * función pura (D1). Lo que un comando crea (un lavado, un cliente, un gasto,
 * una promo, un mensaje) lleva un id que sale del id del comando, no de
 * `Estado.secuencia`: así el mismo comando da el mismo id en cualquier equipo
 * y en cualquier orden, y los que vienen después lo pueden nombrar.
 */

type Resultado = { ok: true; estado: Estado; esperando?: boolean } | { ok: false; errores: Partial<Record<string, string>> };
const hecho = (estado: Estado) => ({ ok: true as const, estado });

type Local = { local: LocalId };
type DelAviso = Local & { avisoId: string };

/** Cada tipo de comando y la función de siempre que lo aplica. `id` es el del comando. */
const ACCIONES = {
  // Mostrador y Detailing
  cargarAuto: (e: Estado, d: DatosAuto, id: string) => cargarAuto(e, d, id),
  // Cola manual (cola-y-carga, S1): el encargado elige cuándo se lava. Que haya lugar lo mira `admitir`.
  pasarALavado: (e: Estado, d: { lavadoId: string }) => hecho(pasarALavado(e, d.lavadoId)),
  pasarASecado: (e: Estado, d: { lavadoId: string }) => hecho(pasarASecado(e, d.lavadoId)),
  // Reunión en Alvear: del lavado, solo desde Secado. Lo frena `admitir` (solo lo nuevo): lo aceptado antes se reaplica igual.
  marcarListo: (e: Estado, d: { lavadoId: string; avisar: boolean }, id: string) => hecho(marcarListo(e, d.lavadoId, d.avisar, id)),
  // QA 23/12, S2: corregir un error de carga o un toque de más.
  anularLavado: (e: Estado, d: { lavadoId: string; motivo?: string }) => anularLavado(e, d.lavadoId, d.motivo),
  // `aCola`: de Lavando a la cola, por un «Lavar» de más.
  volverEtapa: (e: Estado, d: { lavadoId: string; aCola?: boolean }) => volverEtapa(e, d.lavadoId, d.aCola),
  // Reunión en Alvear: «lo coloqué en detailing y lo quiero pasar a lavado normal».
  // Prueba profunda, DEF-B2: de Detailing al lavado lleva la hora de retiro (la pide `admitir`; lo guardado sin ella se reaplica).
  cambiarServicio: (e: Estado, d: { lavadoId: string; servicio: ServicioId; extras: ExtraId[] } & SalidaDelCambio) =>
    cambiarServicio(e, d.lavadoId, d.servicio, d.extras, { salida: d.salida, esperaEnLocal: d.esperaEnLocal, colaManual: d.colaManual }),
  // La hora de retiro de uno ya cargado: sin `esperaEnLocal`, deja de esperar en el local.
  cambiarHora: (e: Estado, d: { lavadoId: string; salida: string; esperaEnLocal?: boolean }) => cambiarHora(e, d.lavadoId, d.salida, d.esperaEnLocal),
  // Caja
  cobrar: (e: Estado, d: { lavadoId: string; medio: MedioId; cuenta?: string; importe?: number }) => hecho(cobrar(e, d.lavadoId, d.medio, d.cuenta, d.importe)),
  deshacerCobro: (e: Estado, d: { lavadoId: string }) => hecho(deshacerCobro(e, d.lavadoId)),
  cargarGasto: (e: Estado, d: DatosGasto, id: string) => cargarGasto(e, d, id),
  editarGasto: (e: Estado, d: { gastoId: string; datos: DatosGasto }) => editarGasto(e, d.gastoId, d.datos),
  anularGasto: (e: Estado, d: { gastoId: string }) => hecho(anularGasto(e, d.gastoId)),
  // Sueldos: se anulan con `anularGasto`.
  pagarSueldo: (e: Estado, d: DatosSueldo & Local, id: string) => pagarSueldo(e, d, id),
  editarSueldo: (e: Estado, d: { sueldoId: string; datos: DatosSueldo }) => editarSueldo(e, d.sueldoId, d.datos),
  arquear: (e: Estado, d: DatosArqueo) => arquear(e, d),
  // Ajustes → catálogo. Los «editar» de Ajustes traen solo los campos que cambiaron (QA total, S21).
  crearServicio: (e: Estado, d: Local & { datos: DatosServicio }, id: string) => crearServicio(e, d.local, d.datos, id),
  editarServicio: (e: Estado, d: Local & { servicio: ServicioId; datos: Partial<DatosServicio> }) => editarServicio(e, d.local, d.servicio, d.datos),
  ofrecerServicio: (e: Estado, d: Local & { servicio: ServicioId; ofrecer: boolean }) => ofrecerServicio(e, d.local, d.servicio, d.ofrecer),
  crearAdicional: (e: Estado, d: Local & { datos: DatosAdicional }, id: string) => crearAdicional(e, d.local, d.datos, id),
  editarAdicional: (e: Estado, d: Local & { extra: ExtraId; datos: Partial<DatosAdicional> }) => editarAdicional(e, d.local, d.extra, d.datos),
  moverServicio: (e: Estado, d: Local & { servicio: ServicioId; despuesDe: ServicioId | null }) => moverServicio(e, d.local, d.servicio, d.despuesDe),
  moverAdicional: (e: Estado, d: Local & { extra: ExtraId; despuesDe: ExtraId | null }) => moverAdicional(e, d.local, d.extra, d.despuesDe),
  ofrecerAdicional: (e: Estado, d: Local & { extra: ExtraId; ofrecer: boolean }) => ofrecerAdicional(e, d.local, d.extra, d.ofrecer),
  // Ajustes → horario, cupos, mensajes, seguimiento y cuentas
  editarHorario: (e: Estado, d: Local & { datos: CambioHorario }) => editarHorario(e, d.local, d.datos),
  editarCupos: (e: Estado, d: Local & { datos: Partial<DatosCupos>; entran?: boolean }) => editarCupos(e, d.local, d.datos, d.entran),
  editarMinutosSecado: (e: Estado, d: Local & { minutos: string }) => editarMinutosSecado(e, d.local, d.minutos),
  editarNegocio: (e: Estado, d: { texto: string }) => editarNegocio(e, d.texto),
  nombrarLocal: (e: Estado, d: Local & { nombre: string }) => nombrarLocal(e, d.local, d.nombre),
  editarAvisoListo: (e: Estado, d: Local & { texto: string }) => editarAvisoListo(e, d.local, d.texto),
  editarDiasCera: (e: Estado, d: Local & { texto: string }) => editarDiasCera(e, d.local, d.texto),
  editarSeguimiento: (e: Estado, d: Local & { datos: Partial<DatosSeguimiento> }) => editarSeguimiento(e, d.local, d.datos),
  agregarCuenta: (e: Estado, d: { nombre: string }) => agregarCuenta(e, d.nombre),
  editarCuenta: (e: Estado, d: { anterior: string; nueva: string }) => editarCuenta(e, d.anterior, d.nueva),
  quitarCuenta: (e: Estado, d: { nombre: string }) => hecho(quitarCuenta(e, d.nombre)),
  restaurarCuentas: (e: Estado, d: { cuentas: string[] }) => hecho(restaurarCuentas(e, d.cuentas)),
  // Promos y mensajes a los clientes
  crearPromo: (e: Estado, d: Local & { promo: NuevaPromo }, id: string) => crearPromo(e, d.local, d.promo, id),
  terminarPromo: (e: Estado, d: Local & { promoId: string }) => hecho(terminarPromo(e, d.local, d.promoId)),
  avisarPromo: (e: Estado, d: Local & { promoId: string | "traeTuAuto" }, id: string) => hecho(avisarPromo(e, d.local, d.promoId, id)),
  mandarMensajeLibre: (e: Estado, d: Local & { texto: string }, id: string) => mandarMensajeLibre(e, d.local, d.texto, id),
  mandarAPerdidos: (e: Estado, d: Local, id: string) => hecho(mandarAPerdidos(e, d.local, id)),
  // Clientes
  nombrarCliente: (e: Estado, d: { clienteId: string; nombre: string }) => hecho(nombrarCliente(e, d.clienteId, d.nombre)),
  corregirTelefono: (e: Estado, d: { clienteId: string; telefono: string }) => corregirTelefono(e, d.clienteId, d.telefono),
  pasarAuto: (e: Estado, d: { patente: string; clienteId: string }) => hecho(pasarAuto(e, d.patente, d.clienteId)),
  recibirPromos: (e: Estado, d: { clienteId: string; recibe: boolean }) => hecho(recibirPromos(e, d.clienteId, d.recibe)),
  // Importar la planilla (S6): solo el dueño.
  altaCliente: (e: Estado, d: DatosAltaCliente, id: string) => altaCliente(e, d, id),
  // Notificaciones
  resolverAviso: (e: Estado, d: DelAviso) => hecho(resolverAviso(e, d.local, d.avisoId)),
  darDeBaja: (e: Estado, d: DelAviso) => hecho(darDeBaja(e, d.local, d.avisoId)),
  ofrecerPremium: (e: Estado, d: DelAviso, id: string) => hecho(ofrecerPremium(e, d.local, d.avisoId, id)),
  aprobarRecordatorio: (e: Estado, d: DelAviso, id: string) => hecho(aprobarRecordatorio(e, d.local, d.avisoId, id)),
  mandarPromoRecontacto: (e: Estado, d: DelAviso, id: string) => hecho(mandarPromoRecontacto(e, d.local, d.avisoId, id)),
  escribirle: (e: Estado, d: DelAviso) => hecho(escribirle(e, d.local, d.avisoId)),
  // Del sistema: el cierre de las 21 (S5). Lo aplica solo el servidor; ningún equipo lo puede mandar.
  // `manda` lo pone el servidor al armarlo (ver `whatsappManda`): volver a aplicarlo da siempre lo mismo.
  cerrarDia: (e: Estado, d: { dia: number; manda: boolean }) => hecho(cerrarDiaDelSistema(e, d.dia, d.manda)),
} satisfies Record<string, (e: Estado, datos: never, id: string) => Resultado>;

type Acciones = typeof ACCIONES;
export type TipoComando = keyof Acciones;
export type DatosDe<T extends TipoComando> = Parameters<Acciones[T]>[1];
export type ResultadoDe<T extends TipoComando> = ReturnType<Acciones[T]>;
/** Lo que pide la pantalla: qué hacer y con qué datos. */
export type PedidoDe<T extends TipoComando> = { tipo: T; datos: DatosDe<T> };
export type Pedido = { [T in TipoComando]: PedidoDe<T> }[TipoComando];
/**
 * El comando completo: el pedido con su id (único: reenviarlo no lo duplica),
 * la hora en que se hizo y el local desde donde se hizo (`null`: algo de los
 * dos, como el nombre del negocio).
 */
export type Comando = Pedido & { id: string; hora: number; local: LocalId | null };

function correr<T extends TipoComando>(e: Estado, c: PedidoDe<T> & { id: string; hora: number }): ResultadoDe<T> {
  const accion = ACCIONES[c.tipo] as (e: Estado, datos: DatosDe<T>, id: string) => ResultadoDe<T>;
  return accion({ ...e, ahora: c.hora }, c.datos, c.id);
}

/** Si un texto es un tipo de comando conocido (lo que llega al servidor puede ser cualquier cosa). */
export const esTipoComando = (tipo: string): tipo is TipoComando => Object.hasOwn(ACCIONES, tipo);

export const NO_CORRESPONDE = "Ya no corresponde: el dato cambió en otro equipo.";
/** Una acción guardada de un tipo que ya no existe (por ejemplo, `editarClaves` de la demo): queda en `fallidas`. */
export const TIPO_DESCONOCIDO = "Este cambio es de una versión anterior y ya no se puede aplicar.";
const NO_VALE = "Los datos no son válidos.";

/** Lo que da aplicar un comando: el estado nuevo, o por qué no se aplicó. */
export type Intento = { ok: true; estado: Estado } | { ok: false; motivo: string };

/**
 * Pone el reloj en la hora del comando y lo aplica. Si no vale (un error de
 * validación, el motivo es el primer error) o ya no corresponde (cobrar algo
 * ya cobrado), dice por qué.
 */
export function intentar(e: Estado, c: Comando): Intento {
  if (!esTipoComando(c.tipo)) return { ok: false, motivo: TIPO_DESCONOCIDO };
  const enHora = { ...e, ahora: c.hora };
  const accion = ACCIONES[c.tipo] as (e: Estado, datos: unknown, id: string) => Resultado;
  const r = accion(enHora, c.datos, c.id);
  if (!r.ok) return { ok: false, motivo: Object.values(r.errores).find(Boolean) ?? NO_VALE };
  return r.estado === enHora ? { ok: false, motivo: NO_CORRESPONDE } : { ok: true, estado: r.estado };
}

/** Como `intentar`, pero si no se aplica devuelve el mismo estado, sin mover el reloj. */
export function aplicar(e: Estado, c: Comando): Estado {
  const r = intentar(e, c);
  return r.ok ? r.estado : e;
}

/**
 * Reglas que valen solo para lo NUEVO: las miran el equipo antes de encolar
 * (`probar`, `hacer`) y el servidor al aceptar (`decidir`), nunca `intentar`.
 * Así una regla nueva no rompe lo ya aceptado, que se reaplica igual al
 * rearmar el estado. Cada una dice por qué no entra, o `null`.
 */
const REGLAS_NUEVAS = {
  // Reunión en Alvear: «es obligatorio secar los autos».
  marcarListo: (e: Estado, d: DatosDe<"marcarListo">) => primeroSecar(e, d.lavadoId),
  pasarALavado: (e: Estado, d: DatosDe<"pasarALavado">) => sinLugarParaLavar(e, d.lavadoId),
  // Hora de salida (S6): «hora obligatoria, con botón Espera en el local». Lo cargado antes sin hora se reaplica igual.
  // «Si bloqueala» (Tomás): la patente que está en «Para retirar» no se carga de nuevo hasta cobrarla.
  cargarAuto: (e: Estado, d: DatosDe<"cargarAuto">) => yaParaRetirar(e, d.local, d.patente) ?? faltaHora(d) ?? duracionInvalida(d) ?? importeInvalido(d.importe),
  // Precio editable (cola-y-carga, S4).
  cobrar: (_e: Estado, d: DatosDe<"cobrar">) => importeInvalido(d.importe),
  // Prueba profunda, DEF-B2: el que pasa de Detailing al lavado necesita la hora, como una carga nueva.
  cambiarServicio: (e: Estado, d: DatosDe<"cambiarServicio">) => faltaHoraAlCambiar(e, d),
  // Sueldos en Caja.
  pagarSueldo: (_e: Estado, d: DatosDe<"pagarSueldo">) => sueldoInvalido(d),
  editarSueldo: (_e: Estado, d: DatosDe<"editarSueldo">) => sueldoInvalido(d.datos),
  editarGasto: (e: Estado, d: DatosDe<"editarGasto">) => esSueldoNoGasto(e, d.gastoId),
} satisfies { [T in TipoComando]?: (e: Estado, d: DatosDe<T>) => string | null };
/** Lo que da `probar` cuando una regla de lo nuevo no lo deja: solo los tipos que tienen una. */
type Vetado<T extends TipoComando> = T extends keyof typeof REGLAS_NUEVAS ? { ok: false; errores: { lavado: string } } : never;

/** Por qué un pedido nuevo no entra ahora (`null`: entra). Lo ya aceptado no pasa por acá. */
export function admitir(e: Estado, p: { tipo: string; datos: unknown }): string | null {
  if (!esTipoComando(p.tipo)) return null;
  const regla = (REGLAS_NUEVAS as Partial<Record<TipoComando, (e: Estado, d: unknown) => string | null>>)[p.tipo];
  return regla ? regla(e, p.datos) : null;
}

/** El id con que se prueba un pedido antes de mandarlo: lo que crea no se guarda. */
const ID_PRUEBA = "prueba";

/**
 * Lo que daría el pedido ahora, sin guardarlo: los errores para mostrar antes
 * de mandarlo, o el estado que va a quedar (para el texto de la confirmación).
 * Un pedido que `admitir` no deja entrar da su motivo (en `errores.lavado`).
 */
export const probar = <T extends TipoComando>(e: Estado, p: PedidoDe<T>): ResultadoDe<T> | Vetado<T> => {
  const motivo = admitir(e, p);
  return motivo ? ({ ok: false, errores: { lavado: motivo } } as Vetado<T>) : correr(e, { ...p, id: ID_PRUEBA, hora: e.ahora });
};

/** Cómo queda el estado si el pedido entra; `null` si no entra o ya no cambia nada (lo hizo otro equipo). */
export function ensayar(e: Estado, p: Pedido): Estado | null {
  if (admitir(e, p)) return null;
  const r = intentar(e, { ...p, id: ID_PRUEBA, hora: e.ahora } as Comando);
  return r.ok ? r.estado : null;
}

/** Un pedido con su tipo, para probarlo y después mandarlo. */
export const pedir = <T extends TipoComando>(tipo: T, datos: DatosDe<T>): PedidoDe<T> => ({ tipo, datos });
