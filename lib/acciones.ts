import { avisar, buscarCliente, cambiarCliente, escribir, escribirDueno, pasarUnMinuto } from "./cambios";
import { cierreDelDia, clienteDeLaCarga, clientesDormidos, descuentoPara, destinatariosPromo, lavadosDe, resumenDelDia, ultimosLavados } from "./consultas";
import { DIA, MINUTO, diasEntre, inicioDelDia } from "./formato";
import * as mensajes from "./mensajes";
import { CON_CERA, DESCUENTO_RECORDATORIO, DIAS_RECORDATORIO, HORA_REPORTE, medios, nombreLocal, nombreMedio, precioCon } from "./negocio";
import { normalizarPatente } from "./patente";
import { leerPesos } from "./pesos";
import { HORA_INICIO, crearJornada } from "./semilla";
import { normalizarTelefono } from "./telefono";
import type { CategoriaId, Cliente, Estado, ExtraId, Lavado, LocalId, MedioId, NuevaPromo, Promo, ServicioId } from "./tipos";

export type DatosAuto = {
  patente: string;
  telefono: string;
  servicio: ServicioId | null;
  local: LocalId;
  extras?: ExtraId[];
  /** Sin tocar (`undefined`), se queda la nota que el cliente ya tenía. */
  nota?: string;
};
export type ErroresAuto = Partial<Record<"patente" | "telefono" | "servicio", string>>;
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
  else if (adentro) errores.patente = `Ese auto ya está adentro, en ${nombreLocal(adentro.local)}.`;
  if (!telefono) errores.telefono = "Poné el celular con característica, por ejemplo 351 555 1234.";
  if (!servicio) errores.servicio = "Elegí un servicio.";
  if (Object.keys(errores).length > 0 || !telefono || !servicio) return { ok: false, errores };

  const id = conocido?.id ?? `n${e.secuencia}`;
  const nota = datos.nota === undefined ? (conocido?.nota ?? null) : datos.nota.trim() || null;
  const nuevo: Cliente = {
    id, autos: [patente], telefono, nombre: null, habitual: false, sinPromos: false, descuento: null, promoEn: null, nota,
  };
  const base = pasarUnMinuto(e);
  const descuento = descuentoPara(e, conocido?.id ?? null, patente);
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
        importe: precioCon(e.catalogo, servicio, extras, descuento?.porcentaje ?? null),
        entro: base.ahora,
        listo: null,
        cobro: null,
      },
    ],
    clienteActivo: id,
  };
  return { ok: true, estado };
}

function terminar(e: Estado, lavadoId: string): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  const cliente = lavado && buscarCliente(e, lavado.clienteId);
  if (!lavado || !cliente || lavado.listo !== null) return e;
  const listo = { ...e, lavados: e.lavados.map((l) => (l.id === lavadoId ? { ...l, listo: e.ahora } : l)) };
  return escribir(listo, cliente.id, { de: "bot", texto: mensajes.autoListo(cliente, lavado, e.avisoListo) });
}

/** El encargado toca Listo: sale el aviso y el teléfono en pantalla pasa a ser el de ese cliente. */
export function marcarListo(e: Estado, lavadoId: string): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado || lavado.listo !== null) return e;
  return { ...terminar(pasarUnMinuto(e), lavadoId), clienteActivo: lavado.clienteId };
}

export type ResultadoMensajes = { ok: true; estado: Estado } | { ok: false; errores: { aviso?: string; dias?: string } };

/** El dueño cambia el aviso de auto listo. Sin {patente}, el cliente no sabría qué auto: no se guarda. */
export function editarAvisoListo(e: Estado, texto: string): ResultadoMensajes {
  const aviso = texto.trim().slice(0, 600);
  if (aviso === "") return { ok: false, errores: { aviso: "Escribí el aviso, por ejemplo: {saludo} Tu auto {patente} ya está listo." } };
  if (!aviso.includes("{patente}")) return { ok: false, errores: { aviso: "El aviso tiene que decir qué auto es: dejá {patente} en el texto." } };
  return { ok: true, estado: { ...e, avisoListo: aviso } };
}

/** A los cuántos días de un premium se avisa que venció la cera. Días enteros, de una semana a un año. */
export function editarDiasCera(e: Estado, texto: string): ResultadoMensajes {
  const limpio = texto.trim();
  const dias = Number(limpio);
  if (!/^\d+$/.test(limpio) || dias < 7 || dias > 365) return { ok: false, errores: { dias: "Poné los días, entre 7 y 365." } };
  return { ok: true, estado: { ...e, diasCera: dias } };
}

/** El cliente pagó un auto ya terminado. Solo una vez. */
export function cobrar(e: Estado, lavadoId: string, medio: MedioId): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado || lavado.listo === null || lavado.cobro) return e;
  const cobro = { medio, hora: e.ahora };
  return { ...e, lavados: e.lavados.map((l) => (l.id === lavadoId ? { ...l, cobro } : l)) };
}

export type DatosServicio = { descripcion: string; precio: string };
export type ResultadoCatalogo = { ok: true; estado: Estado } | { ok: false; errores: { precio?: string } };

/** El precio, como lo escriba el dueño. Cero no: un servicio no se regala desde el catálogo. */
function leerPrecio(texto: string): { ok: true; precio: number } | { ok: false; errores: { precio: string } } {
  const lectura = leerPesos(texto);
  if (!lectura.ok) return { ok: false, errores: { precio: lectura.error } };
  if (lectura.pesos === 0) return { ok: false, errores: { precio: "Poné el precio en pesos, por ejemplo 30.000." } };
  return { ok: true, precio: lectura.pesos };
}

/** El dueño cambia descripción y precio. Vale para lo que se cargue después: cada lavado ya guardó su importe. */
export function editarServicio(e: Estado, servicio: ServicioId, datos: DatosServicio): ResultadoCatalogo {
  const leido = leerPrecio(datos.precio);
  if (!leido.ok) return leido;
  const descripcion = datos.descripcion.trim().slice(0, 120);
  const servicios = { ...e.catalogo.servicios, [servicio]: { descripcion, precio: leido.precio } };
  return { ok: true, estado: { ...e, catalogo: { ...e.catalogo, servicios } } };
}

export function editarAdicional(e: Estado, extra: ExtraId, precio: string): ResultadoCatalogo {
  const leido = leerPrecio(precio);
  if (!leido.ok) return leido;
  const extras = { ...e.catalogo.extras, [extra]: { precio: leido.precio } };
  return { ok: true, estado: { ...e, catalogo: { ...e.catalogo, extras } } };
}

export type ResultadoCuenta = { ok: true; estado: Estado } | { ok: false; errores: { nombre?: string } };

const comparable = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Nombre vacío o repetido (contra efectivo y las otras cuentas) no sirve: en la caja no se distinguirían. */
function leerNombreCuenta(e: Estado, nombre: string, propia?: string) {
  const limpio = nombre.trim().slice(0, 30);
  if (limpio === "") return { ok: false as const, errores: { nombre: "Poné el nombre de la cuenta, por ejemplo Santander." } };
  const repetido = medios(e).find((m) => m !== propia && comparable(nombreMedio(e, m)) === comparable(limpio));
  if (repetido) return { ok: false as const, errores: { nombre: `Ya está ${nombreMedio(e, repetido)}. Poné otro nombre.` } };
  return { ok: true as const, nombre: limpio };
}

/** El dueño suma una cuenta suya: desde ahí se cobra y se paga, y la caja la muestra aparte. */
export function crearCuenta(e: Estado, nombre: string): ResultadoCuenta {
  const leido = leerNombreCuenta(e, nombre);
  if (!leido.ok) return leido;
  const cuenta = { id: `cuenta${e.secuencia}`, nombre: leido.nombre };
  return { ok: true, estado: { ...e, secuencia: e.secuencia + 1, cuentas: [...e.cuentas, cuenta] } };
}

/** Cambia solo el nombre: lo cobrado guarda el id, así que sigue en la misma cuenta. */
export function renombrarCuenta(e: Estado, id: string, nombre: string): ResultadoCuenta {
  const leido = leerNombreCuenta(e, nombre, id);
  if (!leido.ok) return leido;
  return { ok: true, estado: { ...e, cuentas: e.cuentas.map((c) => (c.id === id ? { ...c, nombre: leido.nombre } : c)) } };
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

export type DatosGasto = { local: LocalId; concepto: string; monto: string; medio: MedioId; categoria: CategoriaId };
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

/** Los autos que quedaron adentro se terminan (y se avisan) al cerrar. */
const terminarTodos = (e: Estado): Estado =>
  e.lavados.filter((l) => l.listo === null).reduce((x, l) => terminar(x, l.id), e);

/** Son las 21: se cierra el día y al dueño le llega el reporte. */
export function cerrarDia(e: Estado): Estado {
  const alas21 = inicioDelDia(e.ahora) + HORA_REPORTE * MINUTO;
  if (e.ahora >= alas21) return e;
  const cerrado = { ...terminarTodos(e), ahora: alas21 };
  const texto = mensajes.reporte(resumenDelDia(cerrado), cerrado.ahora, clientesDormidos(cerrado).length, cierreDelDia(cerrado));
  return escribirDueno(cerrado, { de: "bot", texto });
}

/** Adelanta el reloj y manda los recordatorios que habrían salido en el medio. */
export function adelantarDias(e: Estado, dias: number): Estado {
  const cerrado = terminarTodos(cerrarDia(e));
  const dia = inicioDelDia(e.ahora) + dias * DIA;
  const futuro: Estado = {
    ...cerrado,
    ahora: dia + HORA_INICIO * MINUTO,
    lavados: [...cerrado.lavados, ...crearJornada(dia, cerrado.clientes)],
  };

  const ultimos = ultimosLavados(futuro);
  const adentro = new Set(futuro.lavados.filter((l) => l.listo === null).map((l) => l.clienteId));
  const cumplio = (listo: number, ahora: number) => diasEntre(listo, ahora) >= DIAS_RECORDATORIO;

  const conRecordatorio = futuro.clientes.reduce((x, c) => {
    const ultimo = ultimos.get(c.id);
    if (!ultimo?.listo || c.sinPromos || adentro.has(c.id)) return x;
    // Solo los que cumplieron los días en este salto: así nunca se repite.
    if (!cumplio(ultimo.listo, futuro.ahora) || cumplio(ultimo.listo, e.ahora)) return x;
    const descuento = Math.max(c.descuento ?? 0, DESCUENTO_RECORDATORIO);
    const texto = mensajes.recordatorio(c, ultimo.patente, diasEntre(ultimo.listo, futuro.ahora), descuento);
    return escribir(cambiarCliente(x, c.id, { descuento }), c.id, { de: "bot", texto });
  }, futuro);
  return avisarCerasVencidas(conRecordatorio, e.ahora);
}

/** Al equipo: a quién se le venció la cera en este salto del reloj, para ofrecerle otro premium. */
function avisarCerasVencidas(e: Estado, antes: number): Estado {
  const ultimosConCera = new Map<string, Lavado>();
  for (const l of e.lavados) {
    if (l.listo !== null && CON_CERA.includes(l.servicio) && l.listo >= (ultimosConCera.get(l.clienteId)?.listo ?? 0)) {
      ultimosConCera.set(l.clienteId, l);
    }
  }
  return [...ultimosConCera.values()].reduce((x, l) => {
    const cliente = buscarCliente(x, l.clienteId);
    const vencio = (ahora: number) => diasEntre(l.listo ?? 0, ahora) >= e.diasCera;
    if (!cliente || cliente.sinPromos || !vencio(x.ahora) || vencio(antes)) return x;
    const texto = mensajes.ceraVencida(cliente, l, diasEntre(l.listo ?? 0, x.ahora));
    return avisar(x, { clienteId: cliente.id, tipo: "premium", texto });
  }, e);
}

/** El equipo toca "Ofrecérselo": sale el WhatsApp y el aviso queda resuelto. */
export function ofrecerPremium(e: Estado, avisoId: string): Estado {
  const aviso = e.avisos.find((a) => a.id === avisoId && a.tipo === "premium" && !a.resuelto);
  const cliente = aviso && buscarCliente(e, aviso.clienteId);
  if (!aviso || !cliente) return e;
  const ultimo = e.lavados.filter((l) => l.clienteId === cliente.id && CON_CERA.includes(l.servicio)).at(-1);
  const escrito = escribir(pasarUnMinuto(e), cliente.id, {
    de: "bot",
    texto: mensajes.ofertaPremium(cliente, ultimo?.patente ?? cliente.autos[0]),
  });
  return {
    ...escrito,
    avisos: escrito.avisos.map((a) => (a.id === avisoId ? { ...a, resuelto: true } : a)),
    clienteActivo: cliente.id,
  };
}

export function mandarPromo(e: Estado, descuento: number): Estado {
  const lista = destinatariosPromo(e);
  if (lista.length === 0) return e;
  const enviada = lista.reduce((x, { cliente }) => {
    const mejor = Math.max(cliente.descuento ?? 0, descuento);
    const marcado = cambiarCliente(x, cliente.id, { descuento: mejor, promoEn: x.ahora });
    return escribir(marcado, cliente.id, { de: "bot", texto: mensajes.promo(cliente, mejor) });
  }, pasarUnMinuto(e));
  return { ...enviada, clienteActivo: lista[0].cliente.id };
}

export type ResultadoPromo = { ok: true; estado: Estado } | { ok: false; errores: { promo?: string } };

const entero = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max;

/** El dueño arma una promo. Una por tipo: la nueva reemplaza a la anterior del mismo tipo. */
export function crearPromo(e: Estado, nueva: NuevaPromo): ResultadoPromo {
  const numerosBien = entero(nueva.descuento, 5, 90) && (nueva.tipo !== "cadaN" || entero(nueva.cada, 2, 20));
  if (!numerosBien) return { ok: false, errores: { promo: "Revisá los números de la promo." } };
  if (nueva.tipo === "unDia" && nueva.dia < inicioDelDia(e.ahora)) return { ok: false, errores: { promo: "Elegí hoy o un día que venga." } };
  const promo: Promo = { ...nueva, id: `p${e.secuencia}` };
  return {
    ok: true,
    estado: { ...e, secuencia: e.secuencia + 1, promos: [...e.promos.filter((p) => p.tipo !== nueva.tipo), promo] },
  };
}

export const terminarPromo = (e: Estado, id: string): Estado => ({ ...e, promos: e.promos.filter((p) => p.id !== id) });

/** El mensaje de la promo (o el «traé tu auto», sin descuento) a todos los que no pidieron la baja. */
export function avisarPromo(e: Estado, id: string | "traeTuAuto"): Estado {
  const promo = e.promos.find((p) => p.id === id);
  if (!promo && id !== "traeTuAuto") return e;
  const texto = (c: Cliente) => {
    if (!promo) return mensajes.traeTuAuto(c);
    if (promo.tipo === "segundoAuto") return mensajes.promoSegundoAuto(c, promo.descuento);
    if (promo.tipo === "unDia") return mensajes.promoUnDia(c, promo.dia, promo.descuento);
    return mensajes.promoCadaN(c, promo.cada, promo.descuento, promo.cada - (lavadosDe(e, c.id) % promo.cada));
  };
  const lista = e.clientes.filter((c) => !c.sinPromos);
  if (lista.length === 0) return e;
  const enviada = lista.reduce((x, c) => escribir(x, c.id, { de: "bot", texto: texto(c) }), pasarUnMinuto(e));
  return { ...enviada, clienteActivo: lista[0].id };
}

/** El dueño escribe lo que quiera y le llega a todos los que no pidieron la baja. */
export function mandarMensajeLibre(e: Estado, entrada: string): { ok: true; estado: Estado } | { ok: false; errores: { mensaje?: string } } {
  const texto = entrada.trim().slice(0, 500);
  if (texto === "") return { ok: false, errores: { mensaje: "Escribí el mensaje." } };
  const lista = e.clientes.filter((c) => !c.sinPromos);
  const enviada = lista.reduce((x, c) => escribir(x, c.id, { de: "bot", texto: mensajes.libre(c, texto) }), pasarUnMinuto(e));
  return { ok: true, estado: { ...enviada, clienteActivo: lista[0]?.id ?? e.clienteActivo } };
}

export const verTelefonoDe = (e: Estado, clienteId: string): Estado => ({ ...e, clienteActivo: clienteId });
