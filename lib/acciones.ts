import { avisar, buscarCliente, cambiarCliente, cambiarLocal, delLocal, escribir, escribirDueno, pasarUnMinuto } from "./cambios";
import { cierreDelDia, clienteDeLaCarga, clientesDe, descuentoPara, lavadosDe, resumenDelDia } from "./consultas";
import { DIA, MINUTO, diasEntre, inicioDelDia } from "./formato";
import * as mensajes from "./mensajes";
import { CON_CERA, HORA_REPORTE, LOCALES, adicionalDe, esMedio, nombreLocal, precioCon, servicioDe } from "./negocio";
import { normalizarPatente } from "./patente";
import { leerPesos } from "./pesos";
import { HORA_INICIO, crearJornada } from "./semilla";
import { anotarContacto, cortarEnLosDos, paraRecontactarEnTotal, puedeContactar, seguimientoDe, seguir } from "./seguimiento";
import { vencerReservas } from "./reservas";
import { normalizarTelefono } from "./telefono";
import type { Catalogo, CategoriaId, Cliente, Estado, ExtraId, Lavado, LocalDelGasto, LocalId, MedioId, NuevaPromo, Promo, ServicioId } from "./tipos";

export type DatosAuto = {
  patente: string;
  telefono: string;
  servicio: ServicioId | null;
  local: LocalId;
  extras?: ExtraId[];
  /** Sin tocar (`undefined`), se queda la nota que el cliente ya tenía. */
  nota?: string;
  /** Opcional. Vacío no borra el nombre que el cliente ya tenía. */
  nombre?: string;
};
export type ErroresAuto = Partial<Record<"patente" | "telefono" | "servicio" | "extras", string>>;
export type ResultadoCarga = { ok: true; estado: Estado } | { ok: false; errores: ErroresAuto };

export function cargarAuto(e: Estado, datos: DatosAuto): ResultadoCarga {
  const patente = normalizarPatente(datos.patente);
  const telefono = normalizarTelefono(datos.telefono);
  const { servicio, local, extras = [] } = datos;
  const conocido = clienteDeLaCarga(e, patente, telefono ?? "");
  const adentro = patente !== "" && e.lavados.find((l) => l.patente === patente && l.listo === null);

  const errores: ErroresAuto = {};
  if (patente === "") errores.patente = "Falta la patente.";
  else if (/[^A-Z0-9]/.test(patente)) errores.patente = "La patente lleva solo letras y números.";
  else if (patente.length > 8) errores.patente = "Una patente tiene hasta 8 letras y números.";
  else if (patente.length < 5) errores.patente = "Una patente tiene al menos 5 letras y números.";
  // Ninguna patente, de acá o de afuera, es solo letras o solo números.
  else if (!/[A-Z]/.test(patente) || !/\d/.test(patente)) errores.patente = "La patente lleva letras y números.";
  else if (adentro) errores.patente = `Ese auto ya está adentro, en ${nombreLocal(adentro.local)}.`;
  if (!telefono) errores.telefono = "Poné el celular con característica, por ejemplo 351 555 1234.";
  if (!servicio) errores.servicio = "Elegí un servicio.";
  // Solo lo que ese local ofrece hoy: lo que dejó de ofrecerse o es del otro local no se carga (S37).
  const { catalogo } = delLocal(e, local);
  if (servicio && !servicioDe(catalogo, servicio)?.activo) errores.servicio = `Ese servicio no se ofrece en ${nombreLocal(local)}.`;
  if (extras.some((x) => !adicionalDe(catalogo, x)?.activo)) errores.extras = `Ese adicional no se ofrece en ${nombreLocal(local)}.`;
  if (Object.keys(errores).length > 0 || !telefono || !servicio) return { ok: false, errores };

  const id = conocido?.id ?? `n${e.secuencia}`;
  const nota = datos.nota === undefined ? (conocido?.nota ?? null) : datos.nota.trim() || null;
  const nuevo: Cliente = {
    id, autos: [patente], telefono, nombre: null, habitual: false, sinPromos: false, descuento: null, promoEn: null, nota,
  };
  const base = pasarUnMinuto(e);
  const descuento = descuentoPara(e, local, conocido?.id ?? null, patente);
  const usoPersonal = descuento !== null && descuento.porcentaje === conocido?.descuento && descuento.motivo === "promo para que vuelva";
  const estado: Estado = {
    ...base,
    secuencia: e.secuencia + 1,
    // El descuento personal se gasta solo si fue el que se usó. Deja de ser "habitual" para
    // que, al adelantar el reloj, sea el cliente que no volvió.
    clientes: conocido
      ? e.clientes.map((c) =>
          c.id === id
            ? { ...c, autos: c.autos.includes(patente) ? c.autos : [...c.autos, patente], telefono, nota, habitual: false, descuento: usoPersonal ? null : c.descuento }
            : c,
        )
      : [...e.clientes, nuevo],
    lavados: [
      ...e.lavados,
      {
        id: `l${e.secuencia}`,
        clienteId: id,
        patente,
        local,
        servicio,
        extras,
        // Los precios del local donde se carga.
        importe: precioCon(catalogo, servicio, extras, descuento?.porcentaje ?? null),
        entro: base.ahora,
        listo: null,
        cobro: null,
      },
    ],
  };
  // Volvió: los avisos del seguimiento de este cliente desaparecen en los dos locales (S36).
  const activo = cambiarLocal(estado, local, { clienteActivo: id });
  const nombrado = datos.nombre?.trim() ? nombrarCliente(activo, id, datos.nombre) : activo;
  return { ok: true, estado: cortarEnLosDos(nombrado, id) };
}

/** Lo termina a la hora `momento` (por defecto, ahora): el aviso al cliente sale a esa hora. */
function terminar(e: Estado, lavadoId: string, momento = e.ahora): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  const cliente = lavado && buscarCliente(e, lavado.clienteId);
  if (!lavado || !cliente || lavado.listo !== null) return e;
  const listo = { ...e, ahora: momento, lavados: e.lavados.map((l) => (l.id === lavadoId ? { ...l, listo: momento } : l)) };
  // Sale por el WhatsApp del local donde se lavó, con el aviso de ese local.
  const { avisoListo, catalogo } = delLocal(e, lavado.local);
  const texto = mensajes.autoListo(cliente, lavado, avisoListo, catalogo);
  return { ...escribir(listo, lavado.local, cliente.id, { de: "bot", texto }), ahora: e.ahora };
}

/** El encargado toca Listo: sale el aviso y la conversación en pantalla pasa a ser la de ese cliente. */
export function marcarListo(e: Estado, lavadoId: string): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado || lavado.listo !== null) return e;
  return cambiarLocal(terminar(pasarUnMinuto(e), lavadoId), lavado.local, { clienteActivo: lavado.clienteId });
}

export type ResultadoMensajes = { ok: true; estado: Estado } | { ok: false; errores: { aviso?: string; dias?: string } };

/** El dueño cambia el aviso de auto listo. Sin {patente}, el cliente no sabría qué auto: no se guarda. */
export function editarAvisoListo(e: Estado, local: LocalId, texto: string): ResultadoMensajes {
  const aviso = texto.trim().slice(0, 600);
  if (aviso === "") return { ok: false, errores: { aviso: "Escribí el aviso, por ejemplo: {saludo} Tu auto {patente} ya está listo." } };
  if (!aviso.includes("{patente}")) return { ok: false, errores: { aviso: "El aviso tiene que decir qué auto es: dejá {patente} en el texto." } };
  return { ok: true, estado: cambiarLocal(e, local, { avisoListo: aviso }) };
}

/** A los cuántos días de un premium se avisa que venció la cera. Días enteros, de una semana a un año. */
export function editarDiasCera(e: Estado, local: LocalId, texto: string): ResultadoMensajes {
  const limpio = texto.trim();
  const dias = Number(limpio);
  if (!/^\d+$/.test(limpio) || dias < 7 || dias > 365) return { ok: false, errores: { dias: "Poné los días, entre 7 y 365." } };
  return { ok: true, estado: cambiarLocal(e, local, { diasCera: dias }) };
}

/** El cliente pagó un auto ya terminado. Solo una vez, y con uno de los medios fijos. */
export function cobrar(e: Estado, lavadoId: string, medio: MedioId): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado || lavado.listo === null || lavado.cobro || !esMedio(medio)) return e;
  const cobro = { medio, hora: e.ahora };
  return { ...e, lavados: e.lavados.map((l) => (l.id === lavadoId ? { ...l, cobro } : l)) };
}

export type DatosServicio = { nombre: string; descripcion: string; precio: string };
export type DatosAdicional = { nombre: string; precio: string };
type ErroresCatalogo = { nombre?: string; precio?: string; oferta?: string };
export type ResultadoCatalogo = { ok: true; estado: Estado } | { ok: false; errores: ErroresCatalogo };

/** Más largo no entra en la tarjeta de Cargar auto. */
export const MAX_NOMBRE_CATALOGO = 30;

/** El precio, como lo escriba el dueño. Cero no: un servicio no se regala desde el catálogo. */
function leerPrecio(texto: string): { ok: true; precio: number } | { ok: false; errores: { precio: string } } {
  const lectura = leerPesos(texto);
  if (!lectura.ok) return { ok: false, errores: { precio: lectura.error } };
  if (lectura.pesos === 0) return { ok: false, errores: { precio: "Poné el precio en pesos, por ejemplo 30.000." } };
  return { ok: true, precio: lectura.pesos };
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
  catalogo: Catalogo,
  tipo: Tipo,
  local: LocalId,
  datos: { nombre: string; precio: string },
  propio: string | null,
): { ok: true; nombre: string; precio: number } | { ok: false; errores: ErroresCatalogo } {
  const nombre = datos.nombre.trim().replace(/\s+/g, " ");
  const palabra = PALABRA[tipo];
  const errores: ErroresCatalogo = {};
  const igual = catalogo[tipo].find((x) => x.id !== propio && comparable(x.nombre) === comparable(nombre));
  if (nombre === "") errores.nombre = `Poné el nombre del ${palabra}.`;
  else if (nombre.length > MAX_NOMBRE_CATALOGO) errores.nombre = `El nombre tiene hasta ${MAX_NOMBRE_CATALOGO} letras.`;
  else if (igual) {
    errores.nombre = `Ya hay un ${palabra} «${igual.nombre}» en ${nombreLocal(local)}` +
      (igual.activo ? "." : ", que no se ofrece: tocá «Volver a ofrecer».");
  }
  const leido = leerPrecio(datos.precio);
  if (!leido.ok) errores.precio = leido.errores.precio;
  if (!leido.ok || Object.keys(errores).length > 0) return { ok: false, errores };
  return { ok: true, nombre, precio: leido.precio };
}

const noEsta = (tipo: Tipo, local: LocalId): ResultadoCatalogo => ({
  ok: false,
  errores: { nombre: `Ese ${PALABRA[tipo]} no está en ${nombreLocal(local)}.` },
});

const descripcionDe = (texto: string) => texto.trim().slice(0, 120);

/** Un servicio nuevo, solo en el local donde estás (S37). Se ofrece desde ya, al final de la lista. */
export function crearServicio(e: Estado, local: LocalId, datos: DatosServicio): ResultadoCatalogo {
  const { catalogo } = delLocal(e, local);
  const leido = leerItem(catalogo, "servicios", local, datos, null);
  if (!leido.ok) return leido;
  const servicio = { id: `s${e.secuencia}`, nombre: leido.nombre, descripcion: descripcionDe(datos.descripcion), precio: leido.precio, activo: true };
  const estado = cambiarLocal({ ...e, secuencia: e.secuencia + 1 }, local, { catalogo: { ...catalogo, servicios: [...catalogo.servicios, servicio] } });
  return { ok: true, estado };
}

/**
 * El dueño cambia nombre, descripción y precio en un local; el otro queda como
 * estaba. Vale para lo que se cargue después: cada lavado ya guardó su importe
 * (el historial lo nombra como se llama hoy).
 */
export function editarServicio(e: Estado, local: LocalId, servicio: ServicioId, datos: DatosServicio): ResultadoCatalogo {
  const { catalogo } = delLocal(e, local);
  if (!servicioDe(catalogo, servicio)) return noEsta("servicios", local);
  const leido = leerItem(catalogo, "servicios", local, datos, servicio);
  if (!leido.ok) return leido;
  const servicios = catalogo.servicios.map((s) =>
    s.id === servicio ? { ...s, nombre: leido.nombre, descripcion: descripcionDe(datos.descripcion), precio: leido.precio } : s,
  );
  return { ok: true, estado: cambiarLocal(e, local, { catalogo: { ...catalogo, servicios } }) };
}

/** Deja de ofrecerse (o vuelve). No se borra: lo ya lavado lo sigue nombrando. Un local no se queda sin servicios. */
export function ofrecerServicio(e: Estado, local: LocalId, servicio: ServicioId, ofrecer: boolean): ResultadoCatalogo {
  const { catalogo } = delLocal(e, local);
  const actual = servicioDe(catalogo, servicio);
  if (!actual) return noEsta("servicios", local);
  const otrosActivos = catalogo.servicios.filter((s) => s.activo && s.id !== servicio).length;
  if (!ofrecer && actual.activo && otrosActivos === 0) {
    return { ok: false, errores: { oferta: `Tiene que quedar al menos un servicio para ofrecer en ${nombreLocal(local)}.` } };
  }
  const servicios = catalogo.servicios.map((s) => (s.id === servicio ? { ...s, activo: ofrecer } : s));
  return { ok: true, estado: cambiarLocal(e, local, { catalogo: { ...catalogo, servicios } }) };
}

/** Un adicional nuevo, solo en el local donde estás. */
export function crearAdicional(e: Estado, local: LocalId, datos: DatosAdicional): ResultadoCatalogo {
  const { catalogo } = delLocal(e, local);
  const leido = leerItem(catalogo, "extras", local, datos, null);
  if (!leido.ok) return leido;
  const adicional = { id: `x${e.secuencia}`, nombre: leido.nombre, precio: leido.precio, activo: true };
  const estado = cambiarLocal({ ...e, secuencia: e.secuencia + 1 }, local, { catalogo: { ...catalogo, extras: [...catalogo.extras, adicional] } });
  return { ok: true, estado };
}

export function editarAdicional(e: Estado, local: LocalId, extra: ExtraId, datos: DatosAdicional): ResultadoCatalogo {
  const { catalogo } = delLocal(e, local);
  if (!adicionalDe(catalogo, extra)) return noEsta("extras", local);
  const leido = leerItem(catalogo, "extras", local, datos, extra);
  if (!leido.ok) return leido;
  const extras = catalogo.extras.map((x) => (x.id === extra ? { ...x, nombre: leido.nombre, precio: leido.precio } : x));
  return { ok: true, estado: cambiarLocal(e, local, { catalogo: { ...catalogo, extras } }) };
}

/** Los adicionales son opcionales: pueden quedar todos sin ofrecer. */
export function ofrecerAdicional(e: Estado, local: LocalId, extra: ExtraId, ofrecer: boolean): ResultadoCatalogo {
  const { catalogo } = delLocal(e, local);
  if (!adicionalDe(catalogo, extra)) return noEsta("extras", local);
  const extras = catalogo.extras.map((x) => (x.id === extra ? { ...x, activo: ofrecer } : x));
  return { ok: true, estado: cambiarLocal(e, local, { catalogo: { ...catalogo, extras } }) };
}

/** El nombre lo escribe quien conoce al cliente, cuando quiera. Vacío, se borra. */
export const nombrarCliente = (e: Estado, clienteId: string, nombre: string): Estado =>
  cambiarCliente(e, clienteId, { nombre: nombre.trim().slice(0, 60) || null });

/** El encargado tocó el medio equivocado: el auto vuelve a «Por cobrar». */
export function deshacerCobro(e: Estado, lavadoId: string): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado?.cobro) return e;
  return { ...e, lavados: e.lavados.map((l) => (l.id === lavadoId ? { ...l, cobro: null } : l)) };
}

export type DatosGasto = { local: LocalDelGasto; concepto: string; monto: string; medio: MedioId; categoria: CategoriaId };
type ErroresGasto = Partial<Record<"concepto" | "monto", string>>;
export type ResultadoGasto = { ok: true; estado: Estado } | { ok: false; errores: ErroresGasto };

/** La misma validación para cargar y para editar: un gasto no entra distinto por un lado que por otro. */
function leerGasto(datos: DatosGasto): { ok: true; concepto: string; monto: number } | { ok: false; errores: ErroresGasto } {
  const concepto = datos.concepto.trim();
  const lectura = leerPesos(datos.monto);
  const errores: ErroresGasto = {};
  if (concepto === "") errores.concepto = "Escribí en qué se gastó.";
  if (!lectura.ok) errores.monto = lectura.error;
  else if (lectura.pesos === 0) errores.monto = "Poné el monto en pesos, por ejemplo 12.500.";
  if (!lectura.ok || Object.keys(errores).length > 0) return { ok: false, errores };
  return { ok: true, concepto, monto: lectura.pesos };
}

/** Un gasto del día, como lo escriba el encargado: "$ 12.500". */
export function cargarGasto(e: Estado, datos: DatosGasto): ResultadoGasto {
  const leido = leerGasto(datos);
  if (!leido.ok) return leido;
  const { local, medio, categoria } = datos;
  const gasto = { id: `g${e.secuencia}`, local, concepto: leido.concepto, monto: leido.monto, medio, categoria, hora: e.ahora };
  return { ok: true, estado: { ...e, secuencia: e.secuencia + 1, gastos: [...e.gastos, gasto] } };
}

/** Corrige un gasto cargado. Queda el mismo gasto, con su hora: se arregla el dato, no se carga otro. */
export function editarGasto(e: Estado, gastoId: string, datos: DatosGasto): ResultadoGasto {
  const leido = leerGasto(datos);
  if (!leido.ok) return leido;
  const { local, medio, categoria } = datos;
  const gastos = e.gastos.map((g) =>
    g.id === gastoId ? { ...g, local, concepto: leido.concepto, monto: leido.monto, medio, categoria } : g,
  );
  return { ok: true, estado: { ...e, gastos } };
}

/** Un gasto cargado por error se saca: la caja queda como si nunca se hubiera cargado. */
export const anularGasto = (e: Estado, gastoId: string): Estado => ({ ...e, gastos: e.gastos.filter((g) => g.id !== gastoId) });

export type DatosArqueo = { local: LocalId; contado: string; nota: string };
export type ResultadoArqueo = { ok: true; estado: Estado } | { ok: false; errores: { contado?: string; nota?: string } };

/** El encargado cuenta el efectivo de su local, sin el fondo. Volver a contar pisa el de hoy. */
export function arquear(e: Estado, datos: DatosArqueo): ResultadoArqueo {
  if (datos.contado.trim() === "") return { ok: false, errores: { contado: "Poné cuánto efectivo contaste, por ejemplo 139.500." } };
  const lectura = leerPesos(datos.contado);
  if (!lectura.ok) return { ok: false, errores: { contado: lectura.error } };
  const nota = datos.nota.trim();
  // Una diferencia sin explicar no le sirve al dueño: a la noche no sabe si faltó cambio o plata.
  const enCaja = cierreDelDia(e).locales[datos.local - 1].enCaja;
  if (lectura.pesos !== enCaja && nota === "") {
    return { ok: false, errores: { nota: "No coincide: anotá por qué, por ejemplo «faltó cambio»." } };
  }
  const arqueo = { local: datos.local, contado: lectura.pesos, nota: nota === "" ? null : nota, hora: e.ahora };
  const otros = e.arqueos.filter((a) => a.local !== datos.local || inicioDelDia(a.hora) !== inicioDelDia(e.ahora));
  // El reloj avanza: lo que se cobre o gaste después queda después del arqueo.
  return { ok: true, estado: { ...pasarUnMinuto(e), arqueos: [...otros, arqueo] } };
}

/**
 * Cuánto se tarda en cada servicio de la demo, para terminar los autos que
 * quedaron adentro al cerrar. Los que crea el dueño, 45. Siempre de 30 a 60.
 */
const MINUTOS_DE_LAVADO: Record<string, number> = { tradicional: 30, intermedio: 40, premium: 50, superPremium: 60 };

/**
 * A qué hora quedó listo un auto que seguía adentro al cerrar (S31): lo que
 * tarda su servicio después de entrar, nunca después de las 21 de ese día (o de
 * ahora, si ya pasaron) y nunca antes de entrar. No la hora del clic.
 */
function listoAlCerrar(e: Estado, l: Lavado): number {
  const tope = Math.max(inicioDelDia(l.entro) + HORA_REPORTE * MINUTO, e.ahora);
  return Math.max(l.entro, Math.min(l.entro + (MINUTOS_DE_LAVADO[l.servicio] ?? 45) * MINUTO, tope));
}

/** Los autos que quedaron adentro se terminan (y se avisan) al cerrar, cada uno a su hora y en ese orden. */
const terminarTodos = (e: Estado): Estado =>
  e.lavados
    .filter((l) => l.listo === null)
    .map((l) => ({ id: l.id, momento: listoAlCerrar(e, l) }))
    .sort((a, b) => a.momento - b.momento)
    .reduce((x, { id, momento }) => terminar(x, id, momento), e);

/** Son las 21: se cierra el día y al dueño le llega un solo reporte, con los dos locales. */
export function cerrarDia(e: Estado): Estado {
  const alas21 = inicioDelDia(e.ahora) + HORA_REPORTE * MINUTO;
  if (e.ahora >= alas21) return e;
  const cerrado = { ...terminarTodos(e), ahora: alas21 };
  const texto = mensajes.reporte(resumenDelDia(cerrado), cerrado.ahora, paraRecontactarEnTotal(cerrado), cierreDelDia(cerrado));
  return escribirDueno(cerrado, { de: "bot", texto });
}

/**
 * Adelanta el reloj: en cada local cierra las reservas cuyo día pasó (y avisa
 * quién no vino), avisa las ceras vencidas y sigue a los que no vuelven, en ese
 * orden (el premium va primero, en los dos locales).
 */
export function adelantarDias(e: Estado, dias: number): Estado {
  const cerrado = terminarTodos(cerrarDia(e));
  const dia = inicioDelDia(e.ahora) + dias * DIA;
  const futuro: Estado = {
    ...cerrado,
    ahora: dia + HORA_INICIO * MINUTO,
    lavados: [...cerrado.lavados, ...crearJornada(dia, cerrado.clientes)],
  };

  const conReservas = LOCALES.reduce(vencerReservas, futuro);
  const conCeras = LOCALES.reduce(avisarCerasVencidas, conReservas);
  return LOCALES.reduce(seguir, conCeras);
}

/**
 * Al equipo del local: a quién se le venció la cera de un premium hecho ahí,
 * para ofrecerle otro. Uno por premium; espera si le llegó otro mensaje de venta
 * en la semana (de cualquier local), y hasta un mes después de vencida (después
 * ya no es el momento).
 */
function avisarCerasVencidas(e: Estado, local: LocalId): Estado {
  const { diasCera } = delLocal(e, local);
  const ultimosConCera = new Map<string, Lavado>();
  for (const l of e.lavados) {
    if (l.local !== local) continue;
    if (l.listo !== null && CON_CERA.includes(l.servicio) && l.listo >= (ultimosConCera.get(l.clienteId)?.listo ?? 0)) {
      ultimosConCera.set(l.clienteId, l);
    }
  }
  return [...ultimosConCera.values()].reduce((x, l) => {
    const cliente = buscarCliente(x, l.clienteId);
    const dias = diasEntre(l.listo ?? 0, x.ahora);
    const yaAvisado = delLocal(x, local).avisos.some((a) => a.clienteId === l.clienteId && a.tipo === "premium" && a.hora > l.entro);
    const enFecha = dias >= diasCera && dias <= diasCera + 30;
    if (!cliente || !enFecha || yaAvisado || seguimientoDe(x, local, l.clienteId) === null || !puedeContactar(x, local, l.clienteId)) return x;
    const texto = mensajes.ceraVencida(cliente, l, diasEntre(l.listo ?? 0, x.ahora), delLocal(x, local).catalogo);
    return avisar(x, local, { clienteId: cliente.id, tipo: "premium", texto });
  }, e);
}

/** El equipo del local toca "Ofrecérselo": sale el WhatsApp de ese local y el aviso queda resuelto. */
export function ofrecerPremium(e: Estado, local: LocalId, avisoId: string): Estado {
  const aviso = delLocal(e, local).avisos.find((a) => a.id === avisoId && a.tipo === "premium" && !a.resuelto);
  const cliente = aviso && buscarCliente(e, aviso.clienteId);
  if (!aviso || !cliente) return e;
  const ultimo = e.lavados.filter((l) => l.clienteId === cliente.id && l.local === local && CON_CERA.includes(l.servicio)).at(-1);
  const escrito = anotarContacto(
    escribir(pasarUnMinuto(e), local, cliente.id, { de: "bot", texto: mensajes.ofertaPremium(cliente, ultimo?.patente ?? cliente.autos[0]) }),
    local,
    cliente.id,
    "premium",
  );
  return cambiarLocal(escrito, local, (d) => ({
    avisos: d.avisos.map((a) => (a.id === avisoId ? { ...a, resuelto: true } : a)),
    clienteActivo: cliente.id,
  }));
}

export type ResultadoPromo = { ok: true; estado: Estado } | { ok: false; errores: { promo?: string } };

const entero = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max;

/** El dueño arma una promo en un local. Una por tipo: la nueva reemplaza a la anterior del mismo tipo. */
export function crearPromo(e: Estado, local: LocalId, nueva: NuevaPromo): ResultadoPromo {
  const numerosBien = entero(nueva.descuento, 5, 90) && (nueva.tipo !== "cadaN" || entero(nueva.cada, 2, 20));
  if (!numerosBien) return { ok: false, errores: { promo: "Revisá los números de la promo." } };
  if (nueva.tipo === "unDia" && nueva.dia < inicioDelDia(e.ahora)) return { ok: false, errores: { promo: "Elegí hoy o un día que venga." } };
  const promo: Promo = { ...nueva, id: `p${e.secuencia}` };
  const conPromo = cambiarLocal({ ...e, secuencia: e.secuencia + 1 }, local, (d) => ({
    promos: [...d.promos.filter((p) => p.tipo !== nueva.tipo), promo],
  }));
  return { ok: true, estado: conPromo };
}

export const terminarPromo = (e: Estado, local: LocalId, id: string): Estado =>
  cambiarLocal(e, local, (d) => ({ promos: d.promos.filter((p) => p.id !== id) }));

/** A quiénes les llega lo que manda el local: sus clientes, menos los que pidieron la baja (en cualquier local). */
export const destinatariosDelLocal = (e: Estado, local: LocalId) => clientesDe(e, local).filter((c) => !c.sinPromos);

/** El mensaje de la promo del local (o el «traé tu auto», sin descuento) a sus clientes, por su WhatsApp. */
export function avisarPromo(e: Estado, local: LocalId, id: string | "traeTuAuto"): Estado {
  const promo = delLocal(e, local).promos.find((p) => p.id === id);
  if (!promo && id !== "traeTuAuto") return e;
  const texto = (c: Cliente) => {
    if (!promo) return mensajes.traeTuAuto(c, local);
    if (promo.tipo === "segundoAuto") return mensajes.promoSegundoAuto(c, promo.descuento);
    if (promo.tipo === "unDia") return mensajes.promoUnDia(c, promo.dia, promo.descuento);
    return mensajes.promoCadaN(c, promo.cada, promo.descuento, promo.cada - (lavadosDe(e, local, c.id) % promo.cada));
  };
  const lista = destinatariosDelLocal(e, local);
  if (lista.length === 0) return e;
  const enviada = lista.reduce(
    (x, c) => anotarContacto(escribir(x, local, c.id, { de: "bot", texto: texto(c) }), local, c.id, "promo"),
    pasarUnMinuto(e),
  );
  return cambiarLocal(enviada, local, { clienteActivo: lista[0].id });
}

/** El dueño escribe lo que quiera y les llega a los clientes del local que no pidieron la baja. */
export function mandarMensajeLibre(
  e: Estado,
  local: LocalId,
  entrada: string,
): { ok: true; estado: Estado } | { ok: false; errores: { mensaje?: string } } {
  const texto = entrada.trim().slice(0, 500);
  if (texto === "") return { ok: false, errores: { mensaje: "Escribí el mensaje." } };
  const lista = destinatariosDelLocal(e, local);
  const enviada = lista.reduce(
    (x, c) => anotarContacto(escribir(x, local, c.id, { de: "bot", texto: mensajes.libre(c, texto) }), local, c.id, "promo"),
    pasarUnMinuto(e),
  );
  return { ok: true, estado: cambiarLocal(enviada, local, (d) => ({ clienteActivo: lista[0]?.id ?? d.clienteActivo })) };
}

export const verTelefonoDe = (e: Estado, local: LocalId, clienteId: string): Estado =>
  cambiarLocal(e, local, { clienteActivo: clienteId });
