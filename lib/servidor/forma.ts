import type { TipoComando } from "@/lib/comandos";

/**
 * La forma de los datos de cada tipo de comando. Lo que llega al servidor
 * puede ser cualquier cosa: las funciones de `lib/` confían en sus tipos, así
 * que antes de aplicar un comando se revisa que sus datos sean de ese tipo.
 * Una clave de más tampoco pasa (terminaría guardada dentro del estado).
 */

type Regla = (v: unknown) => boolean;

/** Ningún texto de la app es más largo; el tope corta pedidos de varios megas. */
const MAX_TEXTO = 2000;

const texto: Regla = (v) => typeof v === "string" && v.length <= MAX_TEXTO;
const booleano: Regla = (v) => typeof v === "boolean";
const numero: Regla = (v) => typeof v === "number" && Number.isFinite(v);
const unoDe =
  (...valores: unknown[]): Regla =>
  (v) =>
    valores.includes(v);
const opcional =
  (r: Regla): Regla =>
  (v) =>
    v === undefined || r(v);
const nulo =
  (r: Regla): Regla =>
  (v) =>
    v === null || r(v);
const lista =
  (r: Regla): Regla =>
  (v) =>
    Array.isArray(v) && v.length <= 100 && v.every(r);
const objeto =
  (forma: Record<string, Regla>): Regla =>
  (v) =>
    typeof v === "object" &&
    v !== null &&
    !Array.isArray(v) &&
    Object.keys(v).every((k) => Object.hasOwn(forma, k)) &&
    Object.entries(forma).every(([k, r]) => r((v as Record<string, unknown>)[k]));
/** Solo los campos que cambiaron (QA total, S21): puede faltar cualquiera, ninguno de más. */
const parcial = (forma: Record<string, Regla>) => objeto(Object.fromEntries(Object.entries(forma).map(([k, r]) => [k, opcional(r)])));
const algunaDe =
  (...reglas: Regla[]): Regla =>
  (v) =>
    reglas.some((r) => r(v));

const local = unoDe(1, 2);
const medio = unoDe("efectivo", "transferencia", "credito", "debito");
const gasto = objeto({
  local: unoDe(1, 2, "ambos"),
  concepto: texto,
  monto: texto,
  medio,
  categoria: unoDe("insumos", "personal", "servicios", "otro"),
  tipo: opcional(unoDe("diario", "fijo")),
});
/** Un sueldo no puede ser de los dos locales ni pagarse con tarjeta. */
const sueldo = {
  empleado: texto,
  pago: unoDe("dia", "semana", "extra", "adelanto"),
  monto: texto,
  detalle: opcional(texto),
  medio: unoDe("efectivo", "transferencia"),
};
// `minutos` es opcional también al crear: los comandos de antes no lo traen.
const servicio = { nombre: texto, descripcion: texto, precio: texto, minutos: opcional(texto) };
const adicional = { nombre: texto, precio: texto };
const horario = {
  abre: texto,
  cierra: texto,
  cerrados: lista(unoDe(0, 1, 2, 3, 4, 5, 6)),
  lugares: texto,
};
const delAviso = objeto({ local, avisoId: texto });
const deLocal = (forma: Record<string, Regla>) => objeto({ local, ...forma });
const seguimiento = parcial({
  diasPrimeraVez: texto,
  diasRecontactar: texto,
  diasPerdido: texto,
  diasEntreMensajes: texto,
  textoRecordatorio: texto,
  textoPromo: texto,
  automatico: booleano,
});
const promo = algunaDe(
  objeto({ tipo: unoDe("segundoAuto"), descuento: numero }),
  objeto({ tipo: unoDe("cadaN"), cada: numero, descuento: numero }),
  objeto({ tipo: unoDe("unDia"), dia: numero, descuento: numero }),
);

const FORMAS: Record<TipoComando, Regla> = {
  cargarAuto: objeto({
    patente: texto,
    telefono: texto,
    servicio: nulo(texto),
    local,
    extras: opcional(lista(texto)),
    nota: opcional(texto),
    notaVisita: opcional(texto),
    nombre: opcional(texto),
    modelo: opcional(texto),
    salida: opcional(texto),
    esperaEnLocal: opcional(booleano),
    duracion: opcional(numero),
    detailing: opcional(booleano),
    colaManual: opcional(booleano),
    importe: opcional(numero),
  }),
  pasarALavado: objeto({ lavadoId: texto }),
  pasarASecado: objeto({ lavadoId: texto }),
  marcarListo: objeto({ lavadoId: texto, avisar: booleano }),
  anularLavado: objeto({ lavadoId: texto, motivo: opcional(texto) }),
  volverEtapa: objeto({ lavadoId: texto, aCola: opcional(booleano) }),
  cambiarServicio: objeto({ lavadoId: texto, servicio: texto, extras: lista(texto), salida: opcional(texto), esperaEnLocal: opcional(booleano), colaManual: opcional(booleano) }),
  cambiarHora: objeto({ lavadoId: texto, salida: texto, esperaEnLocal: opcional(booleano) }),
  cobrar: objeto({ lavadoId: texto, medio, cuenta: opcional(texto), importe: opcional(numero) }),
  deshacerCobro: objeto({ lavadoId: texto }),
  cargarGasto: gasto,
  editarGasto: objeto({ gastoId: texto, datos: gasto }),
  anularGasto: objeto({ gastoId: texto }),
  pagarSueldo: deLocal(sueldo),
  editarSueldo: objeto({ sueldoId: texto, datos: objeto(sueldo) }),
  arquear: deLocal({ contado: texto, nota: texto, esperado: opcional(numero) }),
  crearServicio: deLocal({ datos: objeto(servicio) }),
  editarServicio: deLocal({ servicio: texto, datos: parcial(servicio) }),
  ofrecerServicio: deLocal({ servicio: texto, ofrecer: booleano }),
  crearAdicional: deLocal({ datos: objeto(adicional) }),
  editarAdicional: deLocal({ extra: texto, datos: parcial(adicional) }),
  moverServicio: deLocal({ servicio: texto, despuesDe: nulo(texto) }),
  moverAdicional: deLocal({ extra: texto, despuesDe: nulo(texto) }),
  ofrecerAdicional: deLocal({ extra: texto, ofrecer: booleano }),
  editarHorario: deLocal({ datos: parcial(horario) }),
  editarCupos: deLocal({ datos: parcial({ secado: texto, detailing: texto }), entran: opcional(booleano) }),
  editarMinutosSecado: deLocal({ minutos: texto }),
  editarNegocio: objeto({ texto }),
  nombrarLocal: deLocal({ nombre: texto }),
  editarAvisoListo: deLocal({ texto }),
  editarDiasCera: deLocal({ texto }),
  editarSeguimiento: deLocal({ datos: seguimiento }),
  agregarCuenta: objeto({ nombre: texto }),
  editarCuenta: objeto({ anterior: texto, nueva: texto }),
  quitarCuenta: objeto({ nombre: texto }),
  restaurarCuentas: objeto({ cuentas: lista(texto) }),
  crearPromo: deLocal({ promo }),
  terminarPromo: deLocal({ promoId: texto }),
  avisarPromo: deLocal({ promoId: texto }),
  mandarMensajeLibre: deLocal({ texto }),
  mandarAPerdidos: deLocal({}),
  nombrarCliente: objeto({ clienteId: texto, nombre: texto }),
  corregirTelefono: objeto({ clienteId: texto, telefono: texto }),
  pasarAuto: objeto({ patente: texto, clienteId: texto }),
  recibirPromos: objeto({ clienteId: texto, recibe: booleano }),
  altaCliente: objeto({ nombre: nulo(texto), telefono: texto, patente: opcional(texto), modelo: opcional(texto) }),
  resolverAviso: delAviso,
  darDeBaja: delAviso,
  ofrecerPremium: delAviso,
  aprobarRecordatorio: delAviso,
  mandarPromoRecontacto: delAviso,
  escribirle: delAviso,
  cerrarDia: objeto({ dia: numero, manda: booleano }),
};

/** Si `datos` tiene la forma que espera un comando de ese tipo. */
export const formaValida = (tipo: TipoComando, datos: unknown) => FORMAS[tipo](datos);
