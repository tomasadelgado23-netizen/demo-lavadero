import { describe, expect, it } from "vitest";
import { arquear, avisarPromo, cargarAuto, cargarGasto, cobrar, corregirTelefono, crearAdicional, crearPromo, crearServicio, deshacerCobro, editarAdicional, editarAvisoListo, editarCupos, editarDiasCera, editarGasto, editarHorario, editarNegocio, editarServicio, editarSueldo, anularGasto, cerrarDiaDelSistema, marcarListo, mandarMensajeLibre, moverAdicional, moverServicio, nombrarCliente, nombrarLocal, ofrecerAdicional, ofrecerPremium, ofrecerServicio, pagarSueldo, pasarALavado, pasarASecado, pasarAuto, recibirPromos, terminarPromo } from "./acciones";
import { adelantarDias } from "./pruebas/adelantar";
import { altaCliente } from "./acciones/alta-cliente";
import { anularLavado, volverEtapa } from "./acciones/anular";
import { cambiarHora } from "./acciones/cambiar-hora";
import { cambiarServicio } from "./acciones/cambiar-servicio";
import { agregarCuenta, editarCuenta, quitarCuenta, restaurarCuentas } from "./acciones/cuentas";
import { darDeBaja, resolverAviso } from "./bot";
import { TIPO_DESCONOCIDO, aplicar, intentar, probar, type Comando, type DatosDe, type Pedido, type TipoComando } from "./comandos";
import { MINUTO, inicioDelDia } from "./formato";
import { estadoDe } from "./lugares";
import { DATOS, nuevo } from "./pruebas/acciones";
import { editarMinutosSecado } from "./estimacion";
import { aprobarRecordatorio, editarSeguimiento, escribirle, mandarAPerdidos, mandarPromoRecontacto, type DatosSeguimiento } from "./seguimiento";
import { SOLO_EL_SISTEMA, autorizar, localQueToca } from "./servidor/permisos";
import { formaValida } from "./servidor/forma";
import type { Aviso, Estado, LocalId } from "./tipos";

/** Lo que devuelve una acción con validación: acá todas tienen que salir bien. */
const bien = (r: { ok: true; estado: Estado } | { ok: false; errores: unknown }): Estado => {
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
};

const datosSeguimiento = (e: Estado, local: LocalId, cambio: Partial<DatosSeguimiento> = {}): DatosSeguimiento => {
  const s = e.locales[local].seguimiento;
  return {
    diasPrimeraVez: String(s.diasPrimeraVez),
    diasRecontactar: String(s.diasRecontactar),
    diasPerdido: String(s.diasPerdido),
    diasEntreMensajes: String(s.diasEntreMensajes),
    textoRecordatorio: s.textoRecordatorio,
    textoPromo: s.textoPromo,
    automatico: s.automatico,
    ...cambio,
  };
};

const SUELDO = { local: 1 as const, empleado: "Nahuel", pago: "semana" as const, monto: "15.000", medio: "efectivo" as const };
const SUELDO_CORREGIDO = { empleado: "Brian", pago: "adelanto" as const, monto: "9.000", detalle: "del lunes", medio: "transferencia" as const };

/**
 * Un día con de todo: el Local 1 aprueba los recordatorios a mano (así queda
 * uno para aprobar), pasaron 15 días (avisos de premium y de recontactar) y el
 * Local 2 tiene una promo armada.
 */
function mundo(): Estado {
  const semilla = nuevo();
  const aMano = bien(editarSeguimiento(semilla, 1, datosSeguimiento(semilla, 1, { automatico: false })));
  const conPromo = bien(crearPromo(adelantarDias(aMano, 15), 2, { tipo: "segundoAuto", descuento: 20 }, "promo-base"));
  // Un sueldo pagado, para corregirlo.
  const conSueldo = bien(pagarSueldo(conPromo, SUELDO, "sueldo-base"));
  // Uno en la cola manual, que espera «Lavar».
  return bien(cargarAuto(conSueldo, { patente: "AH 900 ZZ", telefono: "351 555 0900", servicio: "tradicional", local: 1, nombre: "En Cola", colaManual: true }, "en-cola"));
}

const base = mundo();
/** El comando lleva su hora: el reloj se pone ahí antes de aplicarlo. */
const HORA = base.ahora + 5 * MINUTO;
const enHora: Estado = { ...base, ahora: HORA };

const lavando = base.lavados.find((l) => estadoDe(l) === "lavando" && !l.detailing)!;
/** Secar es obligatorio (reunión en Alvear): «Listo» se toca en Secado. */
const secando = base.lavados.find((l) => estadoDe(l) === "secado")!;
const enCola = base.lavados.find((l) => l.id === "en-cola")!;
const listo = base.lavados.find((l) => estadoDe(l) === "listo")!;
const cobrado = base.lavados.findLast((l) => estadoDe(l) === "cobrado")!;
const gasto = base.gastos.findLast((g) => !g.sueldo)!;
const clienteId = base.clientes[0].id;
const aviso = (local: LocalId, tipo: Aviso["tipo"]) => base.locales[local].avisos.find((a) => a.tipo === tipo && !a.resuelto)!;
const GASTO = { local: 1 as const, concepto: "Agua", monto: "1.500", medio: "efectivo" as const, categoria: "insumos" as const };
const ALTA = { nombre: "Cliente Prueba", telefono: "351 555 0001", patente: "AC 456 DE", modelo: "Fiat Mobi" };

let numero = 0;
const comando = <T extends TipoComando>(tipo: T, datos: DatosDe<T>, local: LocalId | null = 1, hora = HORA): Comando =>
  ({ id: `c${++numero}`, tipo, datos, hora, local }) as Comando;

/**
 * Un caso por tipo: los datos del comando y lo que da llamar la función de
 * siempre, en la hora del comando y con el id del comando. El tipo obliga a
 * que no falte ninguno.
 */
type Caso<T extends TipoComando> = { datos: DatosDe<T>; directo: (e: Estado, id: string) => Estado };
const CASOS: { [T in TipoComando]: Caso<T> } = {
  cargarAuto: { datos: DATOS, directo: (e, id) => bien(cargarAuto(e, DATOS, id)) },
  pasarALavado: { datos: { lavadoId: enCola.id }, directo: (e) => pasarALavado(e, enCola.id) },
  pasarASecado: { datos: { lavadoId: lavando.id }, directo: (e) => pasarASecado(e, lavando.id) },
  marcarListo: { datos: { lavadoId: secando.id, avisar: true }, directo: (e, id) => marcarListo(e, secando.id, true, id) },
  anularLavado: { datos: { lavadoId: lavando.id, motivo: "Se cargó por error" }, directo: (e) => bien(anularLavado(e, lavando.id, "Se cargó por error")) },
  volverEtapa: { datos: { lavadoId: listo.id }, directo: (e) => bien(volverEtapa(e, listo.id)) },
  cambiarServicio: { datos: { lavadoId: lavando.id, servicio: "premium", extras: ["motor"] }, directo: (e) => bien(cambiarServicio(e, lavando.id, "premium", ["motor"])) },
  cambiarHora: { datos: { lavadoId: enCola.id, salida: "19:30", esperaEnLocal: true }, directo: (e) => bien(cambiarHora(e, enCola.id, "19:30", true)) },
  cobrar: { datos: { lavadoId: listo.id, medio: "transferencia", cuenta: "Santander" }, directo: (e) => cobrar(e, listo.id, "transferencia", "Santander") },
  deshacerCobro: { datos: { lavadoId: cobrado.id }, directo: (e) => deshacerCobro(e, cobrado.id) },
  cargarGasto: { datos: GASTO, directo: (e, id) => bien(cargarGasto(e, GASTO, id)) },
  editarGasto: { datos: { gastoId: gasto.id, datos: GASTO }, directo: (e) => bien(editarGasto(e, gasto.id, GASTO)) },
  anularGasto: { datos: { gastoId: gasto.id }, directo: (e) => anularGasto(e, gasto.id) },
  pagarSueldo: { datos: SUELDO, directo: (e, id) => bien(pagarSueldo(e, SUELDO, id)) },
  editarSueldo: { datos: { sueldoId: "sueldo-base", datos: SUELDO_CORREGIDO }, directo: (e) => bien(editarSueldo(e, "sueldo-base", SUELDO_CORREGIDO)) },
  arquear: { datos: { local: 1, contado: "1", nota: "faltó cambio" }, directo: (e) => bien(arquear(e, { local: 1, contado: "1", nota: "faltó cambio" })) },
  crearServicio: {
    datos: { local: 1, datos: { nombre: "Motos", descripcion: "", precio: "9.000" } },
    directo: (e, id) => bien(crearServicio(e, 1, { nombre: "Motos", descripcion: "", precio: "9.000" }, id)),
  },
  editarServicio: {
    datos: { local: 1, servicio: "tradicional", datos: { nombre: "Tradicional", descripcion: "Por fuera", precio: "20.000" } },
    directo: (e) => bien(editarServicio(e, 1, "tradicional", { nombre: "Tradicional", descripcion: "Por fuera", precio: "20.000" })),
  },
  ofrecerServicio: { datos: { local: 1, servicio: "premium", ofrecer: false }, directo: (e) => bien(ofrecerServicio(e, 1, "premium", false)) },
  crearAdicional: { datos: { local: 1, datos: { nombre: "Cera", precio: "5.000" } }, directo: (e, id) => bien(crearAdicional(e, 1, { nombre: "Cera", precio: "5.000" }, id)) },
  editarAdicional: { datos: { local: 1, extra: "motor", datos: { nombre: "Motor", precio: "7.000" } }, directo: (e) => bien(editarAdicional(e, 1, "motor", { nombre: "Motor", precio: "7.000" })) },
  ofrecerAdicional: { datos: { local: 1, extra: "motor", ofrecer: false }, directo: (e) => bien(ofrecerAdicional(e, 1, "motor", false)) },
  moverServicio: { datos: { local: 1, servicio: "premium", despuesDe: null }, directo: (e) => bien(moverServicio(e, 1, "premium", null)) },
  moverAdicional: { datos: { local: 1, extra: "optica", despuesDe: "motor" }, directo: (e) => bien(moverAdicional(e, 1, "optica", "motor")) },
  editarHorario: {
    datos: { local: 1, datos: { abre: "8", cierra: "20", cerrados: [0], lugares: "3" } },
    directo: (e) => bien(editarHorario(e, 1, { abre: "8", cierra: "20", cerrados: [0], lugares: "3" })),
  },
  editarCupos: { datos: { local: 1, datos: { secado: "5", detailing: "2" } }, directo: (e) => bien(editarCupos(e, 1, { secado: "5", detailing: "2" })) },
  editarMinutosSecado: { datos: { local: 1, minutos: "20" }, directo: (e) => bien(editarMinutosSecado(e, 1, "20")) },
  editarNegocio: { datos: { texto: "Lavadero Sierras" }, directo: (e) => bien(editarNegocio(e, "Lavadero Sierras")) },
  nombrarLocal: { datos: { local: 1, nombre: "Sucursal Alvear" }, directo: (e) => bien(nombrarLocal(e, 1, "Sucursal Alvear")) },
  editarAvisoListo: { datos: { local: 1, texto: "Tu auto {patente} está listo." }, directo: (e) => bien(editarAvisoListo(e, 1, "Tu auto {patente} está listo.")) },
  editarDiasCera: { datos: { local: 1, texto: "45" }, directo: (e) => bien(editarDiasCera(e, 1, "45")) },
  editarSeguimiento: {
    datos: { local: 2, datos: datosSeguimiento(base, 2, { diasPerdido: "100" }) },
    directo: (e) => bien(editarSeguimiento(e, 2, datosSeguimiento(base, 2, { diasPerdido: "100" }))),
  },
  agregarCuenta: { datos: { nombre: "Galicia" }, directo: (e) => bien(agregarCuenta(e, "Galicia")) },
  editarCuenta: { datos: { anterior: "Santander", nueva: "Santander Río" }, directo: (e) => bien(editarCuenta(e, "Santander", "Santander Río")) },
  quitarCuenta: { datos: { nombre: "Santander" }, directo: (e) => quitarCuenta(e, "Santander") },
  restaurarCuentas: { datos: { cuentas: ["Galicia"] }, directo: (e) => restaurarCuentas(e, ["Galicia"]) },
  crearPromo: { datos: { local: 1, promo: { tipo: "cadaN", cada: 5, descuento: 30 } }, directo: (e, id) => bien(crearPromo(e, 1, { tipo: "cadaN", cada: 5, descuento: 30 }, id)) },
  terminarPromo: { datos: { local: 2, promoId: "promo-base" }, directo: (e) => terminarPromo(e, 2, "promo-base") },
  avisarPromo: { datos: { local: 2, promoId: "promo-base" }, directo: (e, id) => avisarPromo(e, 2, "promo-base", id) },
  mandarMensajeLibre: { datos: { local: 1, texto: "{saludo} Abrimos el domingo." }, directo: (e, id) => bien(mandarMensajeLibre(e, 1, "{saludo} Abrimos el domingo.", id)) },
  nombrarCliente: { datos: { clienteId, nombre: "Juana" }, directo: (e) => nombrarCliente(e, clienteId, "Juana") },
  corregirTelefono: { datos: { clienteId, telefono: "351 612 9999" }, directo: (e) => bien(corregirTelefono(e, clienteId, "351 612 9999")) },
  pasarAuto: { datos: { patente: "zz 999 zz", clienteId }, directo: (e) => pasarAuto(e, "zz 999 zz", clienteId) },
  recibirPromos: { datos: { clienteId, recibe: false }, directo: (e) => recibirPromos(e, clienteId, false) },
  altaCliente: { datos: ALTA, directo: (e, id) => bien(altaCliente(e, ALTA, id)) },
  resolverAviso: { datos: { local: 2, avisoId: aviso(2, "premium").id }, directo: (e) => resolverAviso(e, 2, aviso(2, "premium").id) },
  darDeBaja: { datos: { local: 1, avisoId: aviso(1, "baja").id }, directo: (e) => darDeBaja(e, 1, aviso(1, "baja").id) },
  ofrecerPremium: { datos: { local: 1, avisoId: aviso(1, "premium").id }, directo: (e, id) => ofrecerPremium(e, 1, aviso(1, "premium").id, id) },
  aprobarRecordatorio: { datos: { local: 1, avisoId: aviso(1, "recordatorio").id }, directo: (e, id) => aprobarRecordatorio(e, 1, aviso(1, "recordatorio").id, id) },
  mandarPromoRecontacto: { datos: { local: 2, avisoId: aviso(2, "recontactar").id }, directo: (e, id) => mandarPromoRecontacto(e, 2, aviso(2, "recontactar").id, id) },
  escribirle: { datos: { local: 2, avisoId: aviso(2, "recontactar").id }, directo: (e) => escribirle(e, 2, aviso(2, "recontactar").id) },
  mandarAPerdidos: { datos: { local: 1 }, directo: (e, id) => mandarAPerdidos(e, 1, id) },
  // Sin WhatsApp conectado (S7): el cierre no avisa a nadie solo.
  cerrarDia: { datos: { dia: inicioDelDia(base.ahora), manda: false }, directo: (e) => cerrarDiaDelSistema(e, inicioDelDia(base.ahora), false) },
};
const TIPOS = Object.keys(CASOS) as TipoComando[];

/**
 * Quién puede mandar cada caso de arriba: "dueno", "suLocal"
 * (los ajustes del local que dicen los datos: su encargado y el dueño), el local que
 * toca (lo mismo) o "todos" (lo compartido, el nombre del negocio y las cuentas).
 */
const QUIEN: Record<TipoComando, LocalId | "dueno" | "suLocal" | "todos" | "sistema"> = {
  cargarAuto: DATOS.local,
  pasarALavado: enCola.local,
  pasarASecado: lavando.local,
  marcarListo: secando.local,
  anularLavado: lavando.local,
  volverEtapa: listo.local,
  cambiarServicio: lavando.local,
  cambiarHora: enCola.local,
  cobrar: listo.local,
  deshacerCobro: cobrado.local,
  cargarGasto: GASTO.local,
  // El gasto de la semilla es del Local 2 y el caso lo pasa al 1: toca los dos, solo el dueño.
  editarGasto: "dueno",
  anularGasto: 2,
  pagarSueldo: 1,
  editarSueldo: 1,
  arquear: 1,
  crearServicio: "suLocal",
  editarServicio: "suLocal",
  ofrecerServicio: "suLocal",
  crearAdicional: "suLocal",
  editarAdicional: "suLocal",
  ofrecerAdicional: "suLocal",
  moverServicio: "suLocal",
  moverAdicional: "suLocal",
  editarHorario: "suLocal",
  editarCupos: "suLocal",
  editarMinutosSecado: "suLocal",
  editarNegocio: "todos",
  nombrarLocal: "suLocal",
  editarAvisoListo: "suLocal",
  editarDiasCera: "suLocal",
  editarSeguimiento: "suLocal",
  agregarCuenta: "todos",
  editarCuenta: "todos",
  quitarCuenta: "todos",
  restaurarCuentas: "todos",
  crearPromo: 1,
  terminarPromo: 2,
  avisarPromo: 2,
  mandarMensajeLibre: 1,
  mandarAPerdidos: 1,
  nombrarCliente: "todos",
  corregirTelefono: "todos",
  pasarAuto: "todos",
  recibirPromos: "todos",
  altaCliente: "dueno",
  resolverAviso: 2,
  darDeBaja: 1,
  ofrecerPremium: 1,
  aprobarRecordatorio: 1,
  mandarPromoRecontacto: 2,
  escribirle: 2,
  // El cierre de las 21 lo manda solo el servidor (S5): ni el dueño.
  cerrarDia: "sistema",
};
/** El local que se guarda cuando no sale de `datos.local`: el de antes del gasto que se edita. */
const LOCAL_DE_DUENO: Partial<Record<TipoComando, LocalId | null>> = { editarGasto: 2 };

/** Todos los ids de lo que se crea: lavados, clientes, gastos, catálogo, promos, avisos y mensajes. */
const ids = (e: Estado) => [
  ...e.lavados.map((l) => l.id),
  ...e.clientes.map((c) => c.id),
  ...e.gastos.map((g) => g.id),
  ...([1, 2] as const).flatMap((l) => {
    const d = e.locales[l];
    return [
      ...d.catalogo.servicios.map((s) => s.id),
      ...d.catalogo.extras.map((x) => x.id),
      ...d.promos.map((p) => p.id),
      ...d.avisos.map((a) => a.id),
      ...Object.values(d.chats).flat().map((m) => m.id),
    ];
  }),
  ...e.chatDueno.map((m) => m.id),
];
const nuevos = (antes: Estado, despues: Estado) => {
  const viejos = new Set(ids(antes));
  return ids(despues).filter((id) => !viejos.has(id));
};

describe("comandos: cada acción del usuario es un dato que se aplica con la función de siempre", () => {
  it.each(TIPOS)("%s: aplicar da lo mismo que la función, en la hora del comando", (tipo) => {
    const caso = CASOS[tipo] as Caso<TipoComando>;
    const c = comando(tipo, caso.datos);
    const esperado = caso.directo(enHora, c.id);
    // Cada caso cambia algo: si no, la comparación no prueba nada.
    expect(esperado).not.toEqual(enHora);
    expect(aplicar(base, c)).toEqual(esperado);
  });

  it.each(TIPOS)("%s: el servidor acepta la forma de sus datos tal como viajan", (tipo) => {
    const c = JSON.parse(JSON.stringify(comando(tipo, (CASOS[tipo] as Caso<TipoComando>).datos))) as Comando;
    expect(formaValida(c.tipo, c.datos)).toBe(true);
  });

  it.each(TIPOS)("%s: el servidor sabe qué local toca y quién lo puede hacer", (tipo) => {
    expect(gasto.local).toBe(2);
    const c = comando(tipo, (CASOS[tipo] as Caso<TipoComando>).datos);
    const quien = QUIEN[tipo];
    const datos = c.datos as { local?: LocalId };
    expect(localQueToca(base, c)).toBe(tipo in LOCAL_DE_DUENO ? LOCAL_DE_DUENO[tipo] : quien === "todos" || quien === "sistema" ? null : quien === "dueno" || quien === "suLocal" ? (datos.local ?? null) : quien);
    expect(autorizar("dueno", base, c) === null).toBe(quien !== "sistema");
    expect(autorizar("sistema", base, c)).toBe(quien === "sistema" ? null : SOLO_EL_SISTEMA);
    for (const rol of [1, 2] as const) {
      const puede = quien === "todos" || quien === rol || (quien === "suLocal" && datos.local === rol);
      expect(autorizar(rol, base, c) === null).toBe(puede);
    }
  });

  it("el servidor no se deja engañar por `c.local`: el local sale de los datos o de lo que nombran", () => {
    const enOtro = { ...comando("cobrar", { lavadoId: listo.id, medio: "efectivo" }), local: listo.local === 1 ? 2 : 1 } as Comando;
    expect(localQueToca(base, enOtro)).toBe(listo.local);
    expect(autorizar(enOtro.local!, base, enOtro)).not.toBeNull();
    // Editar un gasto toca su local de antes y el de después.
    const delUno = { ...gasto, id: "gasto-del-uno", local: 1 as const };
    const conGasto = { ...base, gastos: [...base.gastos, delUno] };
    const mover = comando("editarGasto", { gastoId: delUno.id, datos: { ...GASTO, local: 2 } });
    expect(autorizar(1, conGasto, mover)).not.toBeNull();
    expect(autorizar(2, conGasto, mover)).not.toBeNull();
  });

  it.each(TIPOS)("%s: viaja como JSON y se aplica igual", (tipo) => {
    const c = comando(tipo, (CASOS[tipo] as Caso<TipoComando>).datos);
    const viajado = JSON.parse(JSON.stringify(c)) as Comando;
    expect(aplicar(base, viajado)).toEqual(aplicar(base, c));
  });

  // El cierre de las 21 lo aplica solo el servidor, en su orden, nunca un equipo por adelantado: sus ids de la secuencia son siempre los mismos.
  it.each(TIPOS.filter((t): boolean => t !== "cerrarDia"))("%s: lo que crea lleva un id que sale del comando, no de la secuencia", (tipo) => {
    const c = comando(tipo, (CASOS[tipo] as Caso<TipoComando>).datos);
    for (const id of nuevos(base, aplicar(base, c))) expect(id === c.id || id.startsWith(`${c.id}:`)).toBe(true);
  });

  it("lo que se crea se puede nombrar en un comando que viene después: el lavado, el cliente y el gasto llevan el id del comando", () => {
    const carga = comando("cargarAuto", DATOS);
    const conAuto = aplicar(base, carga);
    const lavado = conAuto.lavados.find((l) => l.id === carga.id);
    expect(lavado?.clienteId).toBe(`${carga.id}:cliente`);
    const seco = aplicar(conAuto, comando("pasarASecado", { lavadoId: carga.id }));
    const listo = aplicar(seco, comando("marcarListo", { lavadoId: carga.id, avisar: true }));
    expect(listo.lavados.find((l) => l.id === carga.id)?.listo).not.toBeNull();
    const g = comando("cargarGasto", GASTO);
    expect(aplicar(base, g).gastos.at(-1)?.id).toBe(g.id);
  });

  it("dos equipos que aplican los mismos comandos en otro orden (los independientes) terminan igual", () => {
    const carga = comando("cargarAuto", DATOS, 2, HORA + MINUTO);
    const gastoNuevo = comando("cargarGasto", GASTO, 1, HORA + 2 * MINUTO);
    const promo = comando("crearPromo", { local: 1, promo: { tipo: "unDia", dia: base.ahora, descuento: 10 } }, 1, HORA + 3 * MINUTO);
    const mensaje = comando("mandarMensajeLibre", { local: 1, texto: "{saludo} Hoy abrimos hasta las 21." }, 1, HORA + 4 * MINUTO);
    // Estos tres nombran lo que creó la carga.
    const seco = comando("pasarASecado", { lavadoId: carga.id }, 2, HORA + 29 * MINUTO);
    const listo = comando("marcarListo", { lavadoId: carga.id, avisar: true }, 2, HORA + 30 * MINUTO);
    const cobro = comando("cobrar", { lavadoId: carga.id, medio: "efectivo" }, 2, HORA + 31 * MINUTO);

    const repetir = (cs: Comando[]) => cs.reduce(aplicar, base);
    const enEquipo = repetir([carga, gastoNuevo, promo, mensaje, seco, listo, cobro]);
    const enServidor = repetir([mensaje, promo, gastoNuevo, carga, seco, listo, cobro]);
    const enOtro = repetir([gastoNuevo, carga, mensaje, promo, seco, listo, cobro]);

    expect(enEquipo.lavados.find((l) => l.id === carga.id)?.cobro?.medio).toBe("efectivo");
    expect(enServidor).toEqual(enEquipo);
    expect(enOtro).toEqual(enEquipo);
  });

  it("un comando que no vale deja el estado como estaba, y `probar` dice por qué antes de mandarlo", () => {
    const sinPatente: Pedido = { tipo: "cargarAuto", datos: { ...DATOS, patente: "" } };
    expect(aplicar(base, { ...sinPatente, id: "malo", hora: HORA, local: 2 } as Comando)).toBe(base);
    // Con hora de salida: sin hora, `probar` frena antes por la hora obligatoria (S6, ver hora-salida.test.ts).
    const r = probar(base, { tipo: "cargarAuto", datos: { ...DATOS, patente: "", salida: "18:00" } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores).toMatchObject({ patente: expect.any(String) });

    const sinNombre = comando("editarNegocio", { texto: "  " });
    expect(aplicar(base, sinNombre)).toBe(base);
    const sinMonto = probar(base, { tipo: "cargarGasto", datos: { ...GASTO, monto: "" } });
    expect(sinMonto.ok).toBe(false);
  });

  it("un comando que ya no corresponde (cobrar dos veces, un lavado que no existe) no cambia nada, ni el reloj", () => {
    const cobro = comando("cobrar", { lavadoId: listo.id, medio: "efectivo" });
    const cobrado = aplicar(base, cobro);
    expect(aplicar(cobrado, comando("cobrar", { lavadoId: listo.id, medio: "debito" }, 1, HORA + MINUTO))).toBe(cobrado);
    expect(aplicar(base, comando("pasarASecado", { lavadoId: "no-existe" }))).toBe(base);
  });

  it("`probar` da el estado que va a quedar: el formulario lo usa para avisar (por ejemplo, si el auto queda esperando)", () => {
    const r = probar(base, { tipo: "cargarAuto", datos: { ...DATOS, salida: "18:00" } });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(typeof r.esperando).toBe("boolean");
      expect(r.estado.lavados.at(-1)?.patente).toBe("AB123CD");
    }
  });
});

describe("un tipo que ya no existe (por ejemplo `editarClaves`, de la demo)", () => {
  it("no se aplica: dice por qué y no rompe", () => {
    const viejo = { id: "viejo", tipo: "editarClaves", datos: { claves: { dueno: "1234", 1: "1111", 2: "2222" } }, hora: HORA, local: null } as unknown as Comando;
    expect(intentar(base, viejo)).toEqual({ ok: false, motivo: TIPO_DESCONOCIDO });
    expect(aplicar(base, viejo)).toBe(base);
    expect(TIPO_DESCONOCIDO).toBe("Este cambio es de una versión anterior y ya no se puede aplicar.");
  });
});
