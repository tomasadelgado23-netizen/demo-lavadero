import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { crearBaseDePrueba, crearUsuarioDePrueba, type BaseDePrueba } from "@/test/base-de-prueba";
import { MINUTO } from "@/lib/formato";
import type { Estado, LocalId } from "@/lib/tipos";
import { accesoA, type Contexto } from "./acceso";
import { DrizzleQueryError } from "drizzle-orm";
import { SIN_PERFIL } from "./acceso";
import { CADA_INSTANTANEA, DATOS_GRANDES, HORA_MALA, MAX_DATOS, MAX_LOTE, NO_SE_PUDO_GUARDAR, SIN_LOCAL_ASIGNADO, atenderComandos, atenderEstado, estadoInicial, leerLote, procesarComandos, traerEstado } from "./comandos";
import { crearSincronizador, type Red } from "@/lib/sincronizacion/sincronizador";
import type { Rechazo } from "@/lib/sincronizacion/cola";
import { cerrarElDia } from "./cierre";
import { acciones, instantaneas } from "./esquema";
import { TIPO_DESCONOCIDO, intentar } from "@/lib/comandos";

// `intentar` de verdad, envuelto: un test puede cambiar la regla de una acción (como un deploy) y despues arreglarla.
vi.mock("@/lib/comandos", async (original) => {
  const real = await original<typeof import("@/lib/comandos")>();
  return { ...real, intentar: vi.fn(real.intentar) };
});

/**
 * La ruta de comandos y la de estado, sin HTTP, contra Postgres (PGlite) con
 * el dueño y dos encargados (S1, S3, S4, D1, D2).
 */

let base: BaseDePrueba;
let dueno: Contexto;
let enc1: Contexto;
let enc2: Contexto;

const HORA = Date.UTC(2026, 11, 10, 12);
/** El reloj del servidor, días después de `HORA`: ningún comando de prueba queda «adelantado», sin importar la fecha de la máquina. */
const SERVIDOR = new Date(Date.UTC(2026, 11, 20));
let numero = 0;
const nuevoId = () => `00000000-0000-4000-8000-${String(++numero).padStart(12, "0")}`;
type Crudo = { id: string; tipo: string; datos: unknown; hora: number; local: LocalId | null };
const comando = (tipo: string, datos: unknown, local: LocalId | null = null): Crudo => ({ id: nuevoId(), tipo, datos, hora: HORA + numero * MINUTO, local });
const auto = (local: LocalId, patente: string) =>
  // Con hora de salida: una carga nueva sin hora no entra (hora de salida, S6).
  comando("cargarAuto", { patente, telefono: "0351 15 555 1234", servicio: "tradicional", local, nombre: "Rita Benítez", salida: "18:00" }, local);

type Resultado = { id: string; aceptada: boolean; motivo: string | null; seq: number };
async function mandar(ctx: Contexto | null, comandos: unknown): Promise<{ status: number; resultados: Resultado[] }> {
  const r = await atenderComandos(base.db, ctx, { comandos }, SERVIDOR);
  return { status: r.status, resultados: r.status === 200 ? ((await r.json()) as { resultados: Resultado[] }).resultados : [] };
}
/** `de`: de quién es la base del equipo que pregunta (por defecto, del mismo que pregunta). */
async function traer(ctx: Contexto | null, desde: string | null = null, de: Contexto | null = ctx) {
  const consulta = new URLSearchParams();
  if (desde !== null) consulta.set("desde", desde);
  if (desde !== null && de) {
    consulta.set("rol", String(de.rol));
    consulta.set("usuario", de.usuarioId);
  }
  const r = await atenderEstado(base.db, ctx, consulta);
  const cuerpo = r.status === 200 ? ((await r.json()) as { seq: number; rol: unknown; estado: Estado }) : null;
  return { status: r.status, cuerpo };
}
const estadoDe = async (ctx: Contexto) => (await traer(ctx)).cuerpo!.estado;
const filas = async () => (await base.db.select().from(acciones)).length;

beforeAll(async () => {
  base = await crearBaseDePrueba();
  const acceso = accesoA(base.db);
  const ids = {
    dueno: await crearUsuarioDePrueba(base.db, "dueno@lavadero.test", { rol: "dueno", local: null }),
    l1: await crearUsuarioDePrueba(base.db, "l1@lavadero.test", { rol: "encargado", local: 1 }),
    l2: await crearUsuarioDePrueba(base.db, "l2@lavadero.test", { rol: "encargado", local: 2 }),
  };
  dueno = (await acceso.contextoDe({ user: { id: ids.dueno } }))!;
  enc1 = (await acceso.contextoDe({ user: { id: ids.l1 } }))!;
  enc2 = (await acceso.contextoDe({ user: { id: ids.l2 } }))!;
});

afterAll(async () => {
  await base.cerrar();
});

beforeEach(async () => {
  await base.cliente.exec("DELETE FROM acciones; DELETE FROM instantaneas;");
});

describe("POST /api/comandos", () => {
  it("sin sesión (sin contexto) es 401 y no guarda nada", async () => {
    expect((await mandar(null, [auto(1, "AB123CD")])).status).toBe(401);
    expect(await filas()).toBe(0);
  });

  it("un lote que no es una lista de comandos con id y tipo es 400 y no guarda nada", async () => {
    for (const malo of ["x", [{ tipo: "cargarAuto", datos: {}, hora: HORA }], [{ ...auto(1, "AB123CD"), id: "no-es-uuid" }]]) {
      expect((await mandar(enc1, malo)).status).toBe(400);
    }
    expect((await atenderComandos(base.db, enc1, null)).status).toBe(400);
    expect(await filas()).toBe(0);
  });

  it("aplica en orden y contesta por comando: aceptada, motivo y seq", async () => {
    const carga = auto(1, "AB123CD");
    // Secar es obligatorio (reunión en Alvear): «A secado» y después «Listo».
    const seco = comando("pasarASecado", { lavadoId: carga.id }, 1);
    const listo = comando("marcarListo", { lavadoId: carga.id, avisar: false }, 1);
    const { status, resultados } = await mandar(enc1, [carga, seco, listo]);
    expect(status).toBe(200);
    expect(resultados.map((r) => [r.id, r.aceptada, r.motivo])).toEqual([
      [carga.id, true, null],
      [seco.id, true, null],
      [listo.id, true, null],
    ]);
    expect(resultados[2].seq).toBeGreaterThan(resultados[1].seq);
    expect(resultados[1].seq).toBeGreaterThan(resultados[0].seq);
    const lavado = (await estadoDe(dueno)).lavados.find((l) => l.id === carga.id);
    expect(lavado?.listo).not.toBeNull();
  });

  it("el autor es el de la sesión y el local guardado sale de los datos, no de `c.local`", async () => {
    await mandar(enc1, [{ ...auto(1, "AB123CD"), local: 2 }]);
    const [fila] = await base.db.select().from(acciones);
    expect(fila).toMatchObject({ usuarioId: "usr_l1@lavadero.test", local: 1, aceptada: true });
  });

  it("reenviar el mismo lote (volvió internet) da los mismos resultados y no guarda ni aplica nada nuevo", async () => {
    const lote = [auto(1, "AB123CD"), comando("editarNegocio", { texto: "   " }), auto(1, "AC456DE")];
    const primera = await mandar(enc1, lote);
    const antes = await filas();
    const estadoAntes = await estadoDe(dueno);
    const segunda = await mandar(enc1, lote);
    expect(segunda).toEqual(primera);
    expect(await filas()).toBe(antes);
    expect((await estadoDe(dueno)).lavados).toEqual(estadoAntes.lavados);
  });

  it("dos encargados mandando a la vez se ordenan: cada lote ve lo que guardó el otro, sin perder nada", async () => {
    const c1 = auto(1, "AB123CD");
    const c2 = auto(2, "AC456DE");
    const lote1 = [c1, comando("pasarASecado", { lavadoId: c1.id }, 1), comando("marcarListo", { lavadoId: c1.id, avisar: false }, 1), comando("cobrar", { lavadoId: c1.id, medio: "efectivo" }, 1)];
    const lote2 = [c2, comando("pasarASecado", { lavadoId: c2.id }, 2), comando("marcarListo", { lavadoId: c2.id, avisar: false }, 2), comando("cobrar", { lavadoId: c2.id, medio: "debito" }, 2)];
    const [r1, r2] = await Promise.all([mandar(enc1, lote1), mandar(enc2, lote2)]);
    expect([...r1.resultados, ...r2.resultados].every((r) => r.aceptada)).toBe(true);
    const seqs = [...r1.resultados, ...r2.resultados].map((r) => r.seq).sort((a, b) => a - b);
    expect(new Set(seqs).size).toBe(8);

    const e = await estadoDe(dueno);
    expect(e.lavados.find((l) => l.id === c1.id)?.cobro?.medio).toBe("efectivo");
    expect(e.lavados.find((l) => l.id === c2.id)?.cobro?.medio).toBe("debito");
    // El cliente es el mismo teléfono: los dos lotes lo comparten y no se duplica.
    expect(e.clientes.filter((c) => c.telefono === e.clientes.find((x) => x.id === e.lavados[0].clienteId)?.telefono)).toHaveLength(1);
  });

  it("cobrar el mismo auto desde dos equipos a la vez: uno entra y el otro queda rechazado", async () => {
    const carga = auto(1, "AB123CD");
    await mandar(enc1, [carga, comando("pasarASecado", { lavadoId: carga.id }, 1), comando("marcarListo", { lavadoId: carga.id, avisar: false }, 1)]);
    const [a, b] = await Promise.all([
      mandar(enc1, [comando("cobrar", { lavadoId: carga.id, medio: "efectivo" }, 1)]),
      mandar(dueno, [comando("cobrar", { lavadoId: carga.id, medio: "debito" }, 1)]),
    ]);
    const aceptadas = [...a.resultados, ...b.resultados].filter((r) => r.aceptada);
    expect(aceptadas).toHaveLength(1);
    expect([...a.resultados, ...b.resultados].find((r) => !r.aceptada)?.motivo).toBe("Ya no corresponde: el dato cambió en otro equipo.");
  });

  it("el encargado de L1 no puede cargar, cobrar ni cargar gastos en L2, ni tocar ajustes generales: quedan rechazados y el estado no cambia", async () => {
    const enL2 = auto(2, "AB123CD");
    await mandar(enc2, [enL2, comando("pasarASecado", { lavadoId: enL2.id }, 2), comando("marcarListo", { lavadoId: enL2.id, avisar: false }, 2)]);
    const antes = await estadoDe(dueno);
    const gasto = { concepto: "Agua", monto: "1.500", medio: "efectivo", categoria: "insumos" };
    const intentos = [
      auto(2, "AC456DE"),
      comando("cobrar", { lavadoId: enL2.id, medio: "efectivo" }, 1),
      comando("cargarGasto", { local: 2, ...gasto }, 1),
      comando("cargarGasto", { local: "ambos", ...gasto }, 1),
      comando("arquear", { local: 2, contado: "0", nota: "" }, 1),
      comando("editarNegocio", { texto: "Otro nombre" }, 1),
      comando("editarDiasCera", { local: 1, texto: "45" }, 1),
      comando("agregarCuenta", { nombre: "Galicia" }, 1),
      comando("editarCuenta", { anterior: "Santander", nueva: "Galicia" }, 1),
      comando("crearServicio", { local: 1, datos: { nombre: "Motos", descripcion: "", precio: "9.000" } }, 1),
      comando("editarHorario", { local: 1, datos: { abre: "8", cierra: "20", cerrados: [0], lugares: "3" } }, 1),
      comando("editarCupos", { local: 1, datos: { secado: "5", detailing: "2" } }, 1),
      comando("editarAvisoListo", { local: 1, texto: "Listo {patente}." }, 1),
      comando("altaCliente", { nombre: "Cliente Prueba", telefono: "3515550001" }, 1),
    ];
    const { status, resultados } = await mandar(enc1, intentos);
    expect(status).toBe(200);
    expect(resultados.map((r) => r.aceptada)).toEqual(intentos.map(() => false));
    expect(resultados.every((r) => typeof r.motivo === "string" && r.motivo.length > 0)).toBe(true);
    expect(await estadoDe(dueno)).toEqual(antes);
    // Quedan guardadas como rechazadas: reenviarlas no las vuelve a probar.
    const rechazadas = await base.db.select().from(acciones);
    expect(rechazadas.filter((f) => !f.aceptada)).toHaveLength(intentos.length);
    expect(rechazadas.filter((f) => !f.aceptada).every((f) => f.local === 1)).toBe(true);
  });

  it("el encargado sí puede lo de su local y lo compartido; el dueño, todo", async () => {
    const gasto = { local: 1, concepto: "Agua", monto: "1.500", medio: "efectivo", categoria: "insumos" };
    const carga = auto(1, "AB123CD");
    const r1 = await mandar(enc1, [carga, comando("cargarGasto", gasto, 1), comando("recibirPromos", { clienteId: `${carga.id}:cliente`, recibe: false })]);
    expect(r1.resultados.map((r) => r.aceptada)).toEqual([true, true, true]);
    const r2 = await mandar(dueno, [auto(2, "AC456DE"), comando("editarNegocio", { texto: "Lavadero Sierras" }), comando("cargarGasto", { ...gasto, local: "ambos" })]);
    expect(r2.resultados.map((r) => r.aceptada)).toEqual([true, true, true]);
  });

  it("una forma inválida (tipo desconocido, datos que no son de ese tipo) queda rechazada sin tocar el estado", async () => {
    const malos = [
      comando("borrarTodo", {}),
      comando("cargarAuto", { patente: 123, telefono: "0351 15 555 1234", servicio: "tradicional", local: 1, nombre: "Rita" }, 1),
      comando("cargarAuto", null, 1),
      comando("cobrar", { lavadoId: "x", medio: "bitcoin" }, 1),
      comando("cargarAuto", { patente: "AB123CD", telefono: "0351 15 555 1234", servicio: "tradicional", local: 3, nombre: "Rita" }, 1),
      comando("cargarAuto", { patente: "AB123CD", telefono: "0351 15 555 1234", servicio: "tradicional", local: 1, nombre: "Rita", extra: true }, 1),
    ];
    const { resultados } = await mandar(dueno, malos);
    expect(resultados.map((r) => [r.aceptada, r.motivo])).toEqual(malos.map(() => [false, "El pedido no tiene la forma esperada."]));
    expect((await estadoDe(dueno)).lavados).toEqual([]);
  });

  it("un comando con errores de validación queda rechazado con el error como motivo", async () => {
    const { resultados } = await mandar(enc1, [comando("cargarAuto", { patente: "", telefono: "0351 15 555 1234", servicio: "tradicional", local: 1, nombre: "Rita", salida: "18:00" }, 1)]);
    expect(resultados[0].aceptada).toBe(false);
    expect(resultados[0].motivo).toMatch(/patente/i);
  });

  it("cargar de nuevo una patente que está para retirar queda rechazado con su motivo, guardado, y el estado no cambia", async () => {
    const carga = auto(1, "AB123CD");
    await mandar(enc1, [carga, comando("pasarASecado", { lavadoId: carga.id }, 1), comando("marcarListo", { lavadoId: carga.id, avisar: false }, 1)]);
    const antes = await estadoDe(dueno);
    const otra = auto(1, "ab 123 cd");
    const { resultados } = await mandar(enc1, [otra]);
    expect(resultados.map((r) => [r.aceptada, r.motivo])).toEqual([[false, "Ese auto ya está en Listos: cobralo antes de cargarlo de nuevo."]]);
    expect(await estadoDe(dueno)).toEqual(antes);
    const fila = (await base.db.select().from(acciones)).find((f) => f.id === otra.id);
    expect(fila?.aceptada).toBe(false);
  });

  it("un id que ya es de otro local es 403 y no se guarda nada", async () => {
    const c = auto(2, "AB123CD");
    await mandar(enc2, [c]);
    expect((await mandar(enc1, [auto(1, "AC456DE"), { ...c, datos: { ...(c.datos as object), local: 1 } }])).status).toBe(403);
    expect(await filas()).toBe(1);
  });

  it(`un lote de más de ${MAX_LOTE} comandos: atiende los primeros ${MAX_LOTE} y contesta solo por esos (el equipo reenvía el resto)`, async () => {
    const lote = Array.from({ length: MAX_LOTE + 3 }, (_, i) => comando("agregarCuenta", { nombre: `Cuenta ${i}` }));
    const { status, resultados } = await mandar(dueno, lote);
    expect(status).toBe(200);
    expect(resultados.map((r) => r.id)).toEqual(lote.slice(0, MAX_LOTE).map((c) => c.id));
    expect(resultados.every((x) => x.aceptada)).toBe(true);
    expect(await filas()).toBe(MAX_LOTE);
    // Lo que sobró llega en el lote siguiente y entra: no se pierde nada.
    const resto = await mandar(dueno, lote.slice(MAX_LOTE));
    expect(resto.resultados.map((r) => r.aceptada)).toEqual([true, true, true]);
    expect((await estadoDe(dueno)).cuentas).toEqual(lote.map((_, i) => `Cuenta ${i}`));
  });

  it("un comando con datos demasiado grandes queda rechazado con su motivo, guardado sin los datos, y el resto del lote entra", async () => {
    const grande = comando("agregarCuenta", { nombre: "x".repeat(MAX_DATOS) });
    const antes = auto(1, "AB123CD");
    const despues = auto(1, "AC456DE");
    const { status, resultados } = await mandar(dueno, [antes, grande, despues]);
    expect(status).toBe(200);
    expect(resultados.map((r) => [r.aceptada, r.motivo])).toEqual([
      [true, null],
      [false, DATOS_GRANDES],
      [true, null],
    ]);
    const fila = (await base.db.select().from(acciones)).find((f) => f.id === grande.id);
    expect(fila).toMatchObject({ aceptada: false, motivo: DATOS_GRANDES, datos: null });
    // Reenviarlo da lo mismo, sin volver a probarlo.
    expect((await mandar(dueno, [grande])).resultados[0]).toMatchObject({ aceptada: false, motivo: DATOS_GRANDES });
  });

  it("un comando que la base no puede guardar queda rechazado y no traba el lote: lo de antes y lo de después entran", async () => {
    const antes = auto(1, "AB123CD");
    // Postgres no guarda el carácter nulo en jsonb: la forma es válida, pero el INSERT falla.
    const envenenado = comando("agregarCuenta", { nombre: "Banco\u0000Nulo" });
    const despues = auto(1, "AC456DE");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { status, resultados } = await mandar(dueno, [antes, envenenado, despues]);
    expect(error).toHaveBeenCalledWith(expect.stringContaining(envenenado.id), expect.anything());
    error.mockRestore();
    expect(status).toBe(200);
    expect(resultados.map((r) => [r.aceptada, r.motivo])).toEqual([
      [true, null],
      [false, NO_SE_PUDO_GUARDAR],
      [true, null],
    ]);
    const e = await estadoDe(dueno);
    expect(e.cuentas ?? []).not.toContain("Banco\u0000Nulo");
    expect(e.lavados.map((l) => l.id)).toEqual([antes.id, despues.id]);
    expect((await base.db.select().from(acciones)).find((f) => f.id === envenenado.id)).toMatchObject({ aceptada: false, datos: null });
    // Reenviado (el equipo no recibió la respuesta): el mismo resultado, sin 500.
    expect((await mandar(dueno, [envenenado])).resultados[0]).toMatchObject({ aceptada: false, motivo: NO_SE_PUDO_GUARDAR });
  });

  it("un tipo con el carácter nulo es 400 y no guarda nada", async () => {
    expect((await mandar(enc1, [{ ...auto(1, "AB123CD"), tipo: "cargar\u0000Auto" }])).status).toBe(400);
    expect(await filas()).toBe(0);
  });

  it("un comando con la hora fuera de rango queda rechazado solo él («La hora del equipo está mal.»), guardado, y el resto del lote entra", async () => {
    const antes = auto(1, "AB123CD");
    const malas = [{ ...auto(1, "AC456DE"), hora: -8.64e15 }, { ...auto(1, "AD789FG"), hora: Date.UTC(2200, 0, 1) }, { ...auto(1, "AE111AA"), hora: "ayer" }];
    const despues = auto(1, "AF222BB");
    const { status, resultados } = await mandar(enc1, [antes, ...malas, despues]);
    expect(status).toBe(200);
    expect(resultados.map((r) => [r.id, r.aceptada, r.motivo])).toEqual([
      [antes.id, true, null],
      ...malas.map((m) => [m.id, false, HORA_MALA]),
      [despues.id, true, null],
    ]);
    expect(HORA_MALA).toBe("La hora del equipo está mal.");
    const guardadas = await base.db.select().from(acciones);
    expect(guardadas.filter((f) => !f.aceptada).map((f) => [f.id, f.motivo, f.local])).toEqual(malas.map((m) => [m.id, HORA_MALA, 1]));
    expect((await estadoDe(dueno)).lavados.map((l) => l.id)).toEqual([antes.id, despues.id]);
    // Reenviado: la misma respuesta.
    expect((await mandar(enc1, [malas[0]])).resultados[0]).toMatchObject({ aceptada: false, motivo: HORA_MALA });
  });

  // Prueba profunda, D1: un equipo con el reloj adelantado cargaba autos «de mañana» y corría el reloj del negocio.
  describe("la hora del comando contra el reloj del servidor (hora de pared de Córdoba)", () => {
    // El servidor a las 17:00 de Córdoba (20:00 UTC) del día de `HORA`.
    const PARED = Date.UTC(2026, 11, 10, 17);
    const REAL = new Date(PARED + 3 * 60 * MINUTO);
    const conHora = (patente: string, hora: number) => ({ ...auto(1, patente), hora });

    const guardadas = async () => (await base.db.select().from(acciones)).sort((a, b) => a.seq - b.seq).map((f) => [f.id, f.aceptada, f.hora.getTime()]);

    it("3 h adelantada entra con la hora de pared del servidor (guardada así), lo de atrás entra en orden, y rearmar da lo mismo; hasta 10 min entra con la suya", async () => {
      const justo = conHora("AB123CD", PARED + 10 * MINUTO);
      const adelantada = conHora("AC456DE", PARED + 3 * 60 * MINUTO);
      const detras = conHora("AD789FG", PARED - MINUTO);
      const resultados = await procesarComandos(base.db, enc1, [justo, adelantada, detras], REAL);
      expect(resultados.map((r) => [r.id, r.aceptada, r.motivo])).toEqual([
        [justo.id, true, null],
        [adelantada.id, true, null],
        [detras.id, true, null],
      ]);
      const esperado = [
        [justo.id, true, justo.hora],
        [adelantada.id, true, PARED],
        [detras.id, true, detras.hora],
      ];
      expect(await guardadas()).toEqual(esperado);
      const entro = [[justo.id, justo.hora], [adelantada.id, PARED], [detras.id, detras.hora]];
      expect((await estadoDe(dueno)).lavados.map((l) => [l.id, l.entro])).toEqual(entro);
      // Reenviada, más tarde: la misma respuesta, sin otra fila ni otra hora.
      expect(await procesarComandos(base.db, enc1, [adelantada], new Date(REAL.getTime() + 60 * MINUTO))).toEqual([resultados[1]]);
      expect(await guardadas()).toEqual(esperado);
      // Rearmar desde las filas guardadas (sin mirar el reloj) da el mismo estado.
      expect((await estadoDe(dueno)).lavados.map((l) => [l.id, l.entro])).toEqual(entro);
    });

    it("el equipo con el reloj adelantado no se traba: sale todo en una vuelta, sin rechazos", async () => {
      const red: Red = {
        quien: async () => enc1.usuarioId,
        entrar: async () => null,
        salir: async () => {},
        enviar: async (cs) => procesarComandos(base.db, enc1, leerLote({ comandos: cs })!, REAL),
        traer: async (desde) => traerEstado(base.db, enc1, desde && { seq: desde.seq, rol: String(desde.rol), usuario: desde.usuario }),
      };
      const rechazos: Rechazo[] = [];
      const sync = crearSincronizador({ red, guardado: { leer: async () => null, guardar: async () => {}, borrar: async () => {} }, alRechazar: (rs) => rechazos.push(...rs), programar: () => {} });
      await sync.iniciar();
      const antes = conHora("AE111AA", PARED);
      const adelantada = conHora("AF222BB", PARED + 3 * 60 * MINUTO);
      const detras = conHora("AG333CC", PARED + 3 * 60 * MINUTO + MINUTO);
      for (const c of [antes, adelantada, detras]) sync.hacer(c as never);
      await sync.sincronizar();
      expect(rechazos).toEqual([]);
      expect(sync.foto()).toMatchObject({ pendientes: 0, trabados: 0 });
      expect(await guardadas()).toEqual([[antes.id, true, PARED], [adelantada.id, true, PARED], [detras.id, true, PARED]]);
    });

    it("una hora del pasado (la cola sin internet que llega 3 h después) entra", async () => {
      const vieja = conHora("AD789FG", PARED - 3 * 60 * MINUTO);
      const [r] = await procesarComandos(base.db, enc1, [vieja], REAL);
      expect(r).toMatchObject({ aceptada: true, motivo: null });
      expect((await estadoDe(dueno)).lavados.map((l) => [l.id, l.entro])).toEqual([[vieja.id, vieja.hora]]);
    });

    it("lo ya aceptado con una hora adelantada se reaplica igual al rearmar el estado", async () => {
      const vieja = conHora("AE111AA", PARED + 3 * 60 * MINUTO);
      await accesoA(base.db).guardarAccion(enc1, { ...vieja, hora: new Date(vieja.hora), local: 1 }, { aceptada: true, motivo: null });
      const e = await estadoDe(dueno);
      expect(e.lavados.map((l) => [l.id, l.entro])).toEqual([[vieja.id, vieja.hora]]);
      expect(e.fallidas).toBeUndefined();
    });
  });

  it("si una aceptada ya no se puede volver a aplicar: la instantánea se escribe igual, la acción queda en `acciones` y en `fallidas` (solo para el dueño) y se avisa una sola vez, al cargar", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const rota = comando("cobrar", { lavadoId: "no-existe", medio: "efectivo" }, 1);
      const fila = await accesoA(base.db).guardarAccion(dueno, { ...rota, hora: new Date(rota.hora), local: 1 }, { aceptada: true, motivo: null });
      // Antes de la instantánea ya se ve y se avisa una vez; pedir el estado de nuevo no llena el log.
      expect((await estadoDe(dueno)).fallidas).toEqual([{ id: rota.id, seq: fila.seq, tipo: "cobrar", motivo: expect.any(String) }]);
      expect(error).toHaveBeenCalledTimes(1);
      expect(error).toHaveBeenCalledWith(expect.stringContaining(rota.id));
      await estadoDe(dueno);
      expect(error).toHaveBeenCalledTimes(1);

      const lote = Array.from({ length: CADA_INSTANTANEA }, (_, i) => comando("agregarCuenta", { nombre: `Cuenta ${i}` }));
      expect((await mandar(dueno, lote)).resultados.every((r) => r.aceptada)).toBe(true);
      const fotos = await base.db.select().from(instantaneas);
      expect(fotos).toHaveLength(1);
      expect((fotos[0].estado as Estado).fallidas?.map((f) => f.id)).toEqual([rota.id]);
      expect(error).toHaveBeenCalledTimes(1);

      // Después de la foto se vuelve a probar (sigue sin poder) pero no se vuelve a avisar, y sigue visible.
      await mandar(dueno, [auto(1, "AB123CD")]);
      await estadoDe(dueno);
      expect(error).toHaveBeenCalledTimes(1);
      const e = await estadoDe(dueno);
      expect(e.fallidas?.map((f) => f.id)).toEqual([rota.id]);
      expect(e.cuentas).toContain(`Cuenta ${CADA_INSTANTANEA - 1}`);
      expect((await base.db.select().from(acciones)).find((f) => f.id === rota.id)).toMatchObject({ aceptada: true, datos: rota.datos });
      // El encargado no recibe la lista.
      expect((await estadoDe(enc1)).fallidas).toBeUndefined();
    } finally {
      error.mockRestore();
    }
  });

  it("una aceptada de un tipo que ya no existe (`editarClaves`) queda en `fallidas` sin romper la carga, y lo demás se aplica", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const vieja = comando("editarClaves", { claves: { dueno: "1234", 1: "1111", 2: "2222" } });
      const fila = await accesoA(base.db).guardarAccion(dueno, { ...vieja, hora: new Date(vieja.hora), local: null }, { aceptada: true, motivo: null });
      expect((await mandar(enc1, [auto(1, "AB123CD")])).resultados[0]).toMatchObject({ aceptada: true });
      const e = await estadoDe(dueno);
      expect(e.fallidas).toEqual([{ id: vieja.id, seq: fila.seq, tipo: "editarClaves", motivo: TIPO_DESCONOCIDO }]);
      expect(e.lavados.map((l) => l.patente)).toEqual(["AB123CD"]);
      expect("claves" in e).toBe(false);
    } finally {
      error.mockRestore();
    }
  });

  it("una instantánea vieja con `claves` no se las manda a nadie", async () => {
    await accesoA(base.db).guardarInstantanea(0, { ...estadoInicial(), claves: { dueno: "1234", 1: "1111", 2: "2222" } });
    await mandar(enc1, [auto(1, "AB123CD")]);
    for (const ctx of [dueno, enc1, enc2]) {
      const r = await traer(ctx);
      expect(r.status).toBe(200);
      expect("claves" in r.cuerpo!.estado).toBe(false);
    }
  });

  it("una fallida de una instantánea NO se vuelve a aplicar sola aunque un deploy la arregle: sigue en `fallidas` y el estado no cambia (se reaplica a mano, ver `fallidas.ts`)", async () => {
    const { intentar: real } = await vi.importActual<typeof import("@/lib/comandos")>("@/lib/comandos");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const rota = comando("agregarCuenta", { nombre: "Cuenta Arreglada" });
      // La regla de este deploy no la deja aplicar.
      vi.mocked(intentar).mockImplementation((e, c) => (c.id === rota.id ? { ok: false, motivo: "Regla vieja." } : real(e, c)));
      await accesoA(base.db).guardarAccion(dueno, { ...rota, hora: new Date(rota.hora), local: null }, { aceptada: true, motivo: null });
      const lote = Array.from({ length: CADA_INSTANTANEA }, (_, i) => comando("agregarCuenta", { nombre: `Cuenta ${i}` }));
      expect((await mandar(dueno, lote)).resultados.every((r) => r.aceptada)).toBe(true);
      const [foto] = await base.db.select().from(instantaneas);
      expect((foto.estado as Estado).fallidas?.map((f) => [f.id, f.motivo])).toEqual([[rota.id, "Regla vieja."]]);
      expect((foto.estado as Estado).cuentas).not.toContain("Cuenta Arreglada");

      // El deploy que la arreglaría: igual no se aplica encima de lo aceptado después.
      vi.mocked(intentar).mockImplementation(real);
      const e = await estadoDe(dueno);
      expect(e.fallidas?.map((f) => [f.id, f.motivo])).toEqual([[rota.id, "Regla vieja."]]);
      expect(e.cuentas).not.toContain("Cuenta Arreglada");
      // Y la próxima instantánea la sigue llevando en `fallidas`, sin aplicar.
      await mandar(dueno, Array.from({ length: CADA_INSTANTANEA }, (_, i) => comando("agregarCuenta", { nombre: `Otra ${i}` })));
      const fotos = await base.db.select().from(instantaneas).orderBy(instantaneas.seq);
      expect(fotos).toHaveLength(2);
      expect((fotos[1].estado as Estado).fallidas?.map((f) => f.id)).toEqual([rota.id]);
      expect((fotos[1].estado as Estado).cuentas).not.toContain("Cuenta Arreglada");
    } finally {
      vi.mocked(intentar).mockImplementation(real);
      error.mockRestore();
    }
  });

  /** La base con el `INSERT` de cada acción (el savepoint) fallando con ese error: un SQLSTATE, o el error tal cual. */
  function conInsertQueFalla(causa: string | Error, veces = Infinity) {
    const error = typeof causa === "string" ? Object.assign(new Error(`falla ${causa}`), { code: causa }) : causa;
    let fallas = 0;
    return new Proxy(base.db, {
      get(destino, prop) {
        if (prop !== "transaction") return Reflect.get(destino, prop, destino);
        return (fn: (tx: unknown) => Promise<unknown>) =>
          destino.transaction((tx) =>
            fn(
              new Proxy(tx, {
                get: (t, p) => {
                  if (p !== "transaction") return Reflect.get(t, p, t) as unknown;
                  if (fallas++ < veces) return () => Promise.reject(new DrizzleQueryError("insert into acciones …", [], error));
                  return Reflect.get(t, p, t) as unknown;
                },
              }),
            ),
          );
      },
    }) as typeof base.db;
  }

  it("cualquier error que no es de datos ni de límites (lock timeout 55P03, sin código, del driver, conexión…) tira (500) y no guarda nada, así el equipo reintenta", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const reintentables = [
        "55P03",
        new Error("timeout sin código"),
        Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }),
        "57014",
        "57P01",
        "08006",
        "40001",
        "40P01",
        "53300",
        "42P01",
        "XX000",
        Object.assign(new Error("read ECONNRESET"), { code: "ECONNRESET" }),
      ];
      for (const causa of reintentables) {
        await expect(procesarComandos(conInsertQueFalla(causa), dueno, [auto(1, "AB123CD"), auto(1, "AC456DE")], SERVIDOR)).rejects.toThrow();
        await expect(atenderComandos(conInsertQueFalla(causa), dueno, { comandos: [auto(1, "AD789FG")] }, SERVIDOR)).rejects.toThrow();
      }
      expect(await filas()).toBe(0);
    } finally {
      error.mockRestore();
    }
  });

  it.each([["22P05"], ["23505"], ["54000"], ["54001"]])(
    "un error determinista de datos o de límites (%s) rechaza solo ese comando (NO_SE_PUDO_GUARDAR) y el lote sigue: no traba al equipo reenviando para siempre",
    async (causa) => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        const malo = auto(1, "AB123CD");
        const bueno = auto(1, "AC456DE");
        const r = await procesarComandos(conInsertQueFalla(causa, 1), dueno, [malo, bueno], SERVIDOR);
        expect(r).toEqual([expect.objectContaining({ id: malo.id, aceptada: false, motivo: NO_SE_PUDO_GUARDAR }), expect.objectContaining({ id: bueno.id, aceptada: true, motivo: null })]);
        expect((await base.db.select().from(acciones)).map((f) => [f.id, f.aceptada, f.motivo])).toEqual(
          expect.arrayContaining([
            [malo.id, false, NO_SE_PUDO_GUARDAR],
            [bueno.id, true, null],
          ]),
        );
        expect((await estadoDe(dueno)).lavados.map((l) => l.id)).toEqual([bueno.id]);
      } finally {
        error.mockRestore();
      }
    },
  );

  it("con sesión pero sin perfil (sin local asignado) es 403 con su motivo, y no guarda nada", async () => {
    const r = await atenderComandos(base.db, SIN_PERFIL, { comandos: [auto(1, "AB123CD")] });
    expect(r.status).toBe(403);
    expect(await r.json()).toEqual({ error: SIN_LOCAL_ASIGNADO, codigo: "sin_perfil" });
    expect(SIN_LOCAL_ASIGNADO).toBe("Tu usuario no tiene un local asignado. Pedile al dueño que te lo asigne.");
    expect(await filas()).toBe(0);
  });

  it(`cada ${CADA_INSTANTANEA} aceptadas guarda una instantánea, y el estado sale igual desde ella`, async () => {
    const lote = Array.from({ length: CADA_INSTANTANEA }, (_, i) => comando("agregarCuenta", { nombre: `Cuenta ${i}` }));
    await mandar(dueno, lote);
    const fotos = await base.db.select().from(instantaneas);
    expect(fotos).toHaveLength(1);
    const despues = auto(1, "AB123CD");
    await mandar(dueno, [despues]);
    const e = await estadoDe(dueno);
    expect(e.cuentas).toEqual(expect.arrayContaining([`Cuenta 0`, `Cuenta ${CADA_INSTANTANEA - 1}`]));
    expect(e.lavados.map((l) => l.id)).toEqual([despues.id]);
  });
});

describe("el local sale de los datos o de lo nombrado, nunca de `comando.local` (verificador T3)", () => {
  /** La semilla de prueba como instantánea: tiene lavados, gastos, avisos y promos en los dos locales. */
  let semilla: Estado;
  beforeEach(async () => {
    const { nuevo } = await import("@/lib/pruebas/acciones");
    const { crearPromo } = await import("@/lib/acciones");
    const r = crearPromo(nuevo(), 2, { tipo: "segundoAuto", descuento: 20 }, "promo-l2");
    if (!r.ok) throw new Error("promo");
    // Uno de cada cosa, con id conocido: adentro, listo sin cobrar, un gasto y un aviso abierto.
    const e = r.estado;
    const molde = e.lavados[0];
    const lavado = (id: string, local: LocalId, listo: number | null) => ({ ...molde, id, local, listo, cobro: null, esperando: undefined, secado: undefined, detailing: undefined });
    const aviso = { id: "aviso-l2", clienteId: molde.clienteId, tipo: "premium" as const, texto: "Venció la cera", hora: e.ahora, resuelto: false };
    semilla = {
      ...e,
      lavados: [...e.lavados, lavado("l2-adentro", 2, null), lavado("l2-listo", 2, e.ahora), lavado("l1-adentro", 1, null)],
      gastos: [...e.gastos, { ...e.gastos[0], id: "gasto-l2", local: 2 }],
      locales: { ...e.locales, 2: { ...e.locales[2], avisos: [...e.locales[2].avisos, aviso] } },
    };
    await accesoA(base.db).guardarInstantanea(0, semilla);
  });

  const delL2 = () => {
    const busca = <T extends { id: string }>(xs: T[], id: string) => xs.find((x) => x.id === id)!;
    return {
      lavando: busca(semilla.lavados, "l2-adentro"),
      listo: busca(semilla.lavados, "l2-listo"),
      gasto: busca(semilla.gastos, "gasto-l2"),
      aviso: busca(semilla.locales[2].avisos, "aviso-l2"),
    };
  };

  it("con `comando.local` = 1, el encargado de L1 no cambia nada de L2 ni lo general", async () => {
    const { lavando, listo, gasto, aviso } = delL2();
    const g = { concepto: "Agua", monto: "1.500", medio: "efectivo", categoria: "insumos" };
    const intentos = [
      auto(2, "AB123CD"),
      comando("editarDiasCera", { local: 2, texto: "45" }, 1),
      comando("pasarASecado", { lavadoId: lavando.id }, 1),
      comando("marcarListo", { lavadoId: lavando.id, avisar: false }, 1),
      comando("cobrar", { lavadoId: listo.id, medio: "efectivo" }, 1),
      comando("anularGasto", { gastoId: gasto.id }, 1),
      comando("editarGasto", { gastoId: gasto.id, datos: { local: 1, ...g } }, 1),
      comando("resolverAviso", { local: 2, avisoId: aviso.id }, 1),
      comando("terminarPromo", { local: 2, promoId: "promo-l2" }, 1),
      comando("mandarAPerdidos", { local: 2 }, 1),
      comando("editarNegocio", { texto: "Otro" }, 1),
      comando("quitarCuenta", { nombre: "Santander" }, 1),
      comando("editarCuenta", { anterior: "Santander", nueva: "Santander Río" }, 1),
    ];
    const { resultados } = await mandar(enc1, intentos);
    expect(resultados.map((r) => r.aceptada)).toEqual(intentos.map(() => false));
    expect(await estadoDe(dueno)).toEqual(semilla);
  });

  it("el dueño cambia el nombre de una cuenta: se guarda sin local y lo cobrado la sigue", async () => {
    const editar = comando("editarCuenta", { anterior: "Santander", nueva: "Santander Río" }, 1);
    const { resultados } = await mandar(dueno, [editar]);
    expect(resultados[0]).toMatchObject({ aceptada: true, motivo: null });
    const e = await estadoDe(dueno);
    expect(e.cuentas).toContain("Santander Río");
    expect(e.cuentas).not.toContain("Santander");
    expect(e.lavados.some((l) => l.cobro?.cuenta === "Santander")).toBe(false);
    const fila = (await base.db.select().from(acciones)).find((f) => f.id === editar.id);
    expect(fila?.local).toBeNull();
  });

  it("un aviso o una promo de L2 nombrados con `local: 1` no se encuentran en L1: no cambia nada", async () => {
    const { aviso } = delL2();
    const intentos = [
      comando("resolverAviso", { local: 1, avisoId: aviso.id }, 1),
      comando("darDeBaja", { local: 1, avisoId: aviso.id }, 1),
      comando("escribirle", { local: 1, avisoId: aviso.id }, 1),
      comando("terminarPromo", { local: 1, promoId: "promo-l2" }, 1),
    ];
    const { resultados } = await mandar(enc1, intentos);
    expect(resultados.map((r) => r.aceptada)).toEqual(intentos.map(() => false));
    expect(await estadoDe(dueno)).toEqual(semilla);
  });

  it("lo de su local entra y se guarda con el local que sale de los datos, aunque `comando.local` diga otro", async () => {
    const lavando = semilla.lavados.find((l) => l.id === "l1-adentro")!;
    const c = { ...comando("pasarASecado", { lavadoId: lavando.id }), local: 2 as const };
    const enc2Intenta = { ...comando("pasarASecado", { lavadoId: lavando.id }), local: 2 as const };
    expect((await mandar(enc2, [enc2Intenta])).resultados[0].aceptada).toBe(false);
    expect((await mandar(enc1, [c])).resultados[0].aceptada).toBe(true);
    const fila = (await base.db.select().from(acciones)).find((f) => f.id === c.id);
    expect(fila?.local).toBe(1);
  });

  it("tipos que no son de la lista (aunque existan en Object) y datos null quedan rechazados, sin tirar", async () => {
    const malos = ["noExiste", "__proto__", "hasOwnProperty", "constructor", "toString"].map((t) => comando(t, {}));
    malos.push(comando("cobrar", null, 1), comando("editarNegocio", undefined));
    const { status, resultados } = await mandar(dueno, malos);
    expect(status).toBe(200);
    expect(resultados.map((r) => [r.aceptada, r.motivo])).toEqual(malos.map(() => [false, "El pedido no tiene la forma esperada."]));
    expect(await estadoDe(dueno)).toEqual(semilla);
  });

  it("el veredicto, el autor y el seq los pone el servidor: lo que diga el pedido se ignora", async () => {
    const trucho = { ...comando("editarNegocio", { texto: "Otro" }), aceptada: true, motivo: null, usuarioId: "usr_dueno@lavadero.test", seq: 1 };
    const { resultados } = await mandar(enc1, [trucho]);
    expect(resultados[0]).toMatchObject({ aceptada: false, motivo: "Eso lo cambia solo el dueño." });
    const [fila] = await base.db.select().from(acciones);
    expect(fila).toMatchObject({ usuarioId: "usr_l1@lavadero.test", aceptada: false });
  });

  it("la instantánea también se recorta por rol: el encargado no recibe nada de L2", async () => {
    const e1 = await estadoDe(enc1);
    expect(e1.lavados.every((l) => l.local === 1)).toBe(true);
    expect(e1.locales[2].avisos).toEqual([]);
    expect(e1.locales[2].promos).toEqual([]);
    expect(e1.chatDueno).toEqual([]);
  });
});

describe("GET /api/estado", () => {
  it("sin sesión es 401", async () => {
    expect((await traer(null)).status).toBe(401);
  });

  it("con sesión pero sin perfil es 403 con el motivo y el código `sin_perfil`", async () => {
    const r = await atenderEstado(base.db, SIN_PERFIL, new URLSearchParams());
    expect(r.status).toBe(403);
    expect(await r.json()).toEqual({ error: SIN_LOCAL_ASIGNADO, codigo: "sin_perfil" });
  });

  it("sin nada guardado, devuelve un estado vacío con seq 0", async () => {
    const { status, cuerpo } = await traer(enc1);
    expect(status).toBe(200);
    expect(cuerpo?.seq).toBe(0);
    expect(cuerpo?.rol).toBe(1);
    expect(cuerpo?.estado.lavados).toEqual([]);
  });

  it("si no cambió nada desde ese seq es 204; si cambió, el estado nuevo con su seq", async () => {
    const { resultados } = await mandar(enc1, [auto(1, "AB123CD")]);
    const { cuerpo } = await traer(enc1);
    expect(cuerpo?.seq).toBe(resultados[0].seq);
    expect((await traer(enc1, String(cuerpo!.seq))).status).toBe(204);

    // Uno rechazado no cambia el estado: sigue 204.
    await mandar(enc1, [comando("editarNegocio", { texto: "Otro" })]);
    expect((await traer(enc1, String(cuerpo!.seq))).status).toBe(204);

    const otro = await mandar(enc2, [auto(2, "AC456DE")]);
    const nuevo = await traer(enc1, String(cuerpo!.seq));
    expect(nuevo.status).toBe(200);
    expect(nuevo.cuerpo?.seq).toBe(otro.resultados[0].seq);
  });

  it("una base de otro rol o de otro usuario nunca recibe 204: le llega el estado de quien pregunta", async () => {
    await mandar(dueno, [auto(1, "AB123CD"), auto(2, "AC456DE")]);
    const delDueno = (await traer(dueno)).cuerpo!;
    // La base es del dueño (otro usuario y otro rol), o el pedido no dice de quién es: estado completo de enc1.
    for (const r of [await traer(enc1, String(delDueno.seq), dueno), await atenderEstado(base.db, enc1, new URLSearchParams({ desde: String(delDueno.seq) })).then(async (x) => ({ status: x.status, cuerpo: x.status === 200 ? ((await x.json()) as { rol: unknown; estado: Estado }) : null }))]) {
      expect(r.status).toBe(200);
      expect(r.cuerpo?.rol).toBe(1);
      expect(r.cuerpo?.estado.lavados.map((l) => l.local)).toEqual([1]);
      expect(r.cuerpo?.estado.chatDueno).toEqual([]);
    }
    // El mismo usuario con otro rol (le cambiaron el perfil): tampoco 204.
    const conOtroRol = new URLSearchParams({ desde: String(delDueno.seq), rol: "2", usuario: enc1.usuarioId });
    expect((await atenderEstado(base.db, enc1, conOtroRol)).status).toBe(200);
    // Su propia base al día: 204.
    expect((await traer(enc1, String(delDueno.seq))).status).toBe(204);
  });

  it("un `desde` que no es un número es 400", async () => {
    expect((await traer(enc1, "abc")).status).toBe(400);
  });

  it("el encargado recibe su local, sin el otro y sin el resumen del dueño", async () => {
    await mandar(dueno, [auto(1, "AB123CD"), auto(2, "AC456DE")]);
    // El cierre de las 21 deja el resumen en el chat del dueño.
    await cerrarElDia(base.db, new Date(Date.UTC(2026, 11, 11, 0, 5)));
    const e1 = (await traer(enc1)).cuerpo!;
    expect(e1.rol).toBe(1);
    expect(e1.estado.lavados.map((l) => l.local)).toEqual([1]);
    expect(e1.estado.chatDueno).toEqual([]);
    const todo = (await traer(dueno)).cuerpo!;
    expect(todo.rol).toBe("dueno");
    expect(todo.estado.lavados.map((l) => l.local)).toEqual([1, 2]);
    expect(todo.estado.chatDueno).toHaveLength(1);
  });
});

describe("el tiempo de lavado de cada servicio", () => {
  it("lo cambia solo el dueño, y un cambio de antes, sin ese dato, no lo borra", async () => {
    const minutos = (valor: string) => comando("editarServicio", { local: 1, servicio: "premium", datos: { minutos: valor } }, 1);
    const premium = async () => (await estadoDe(dueno)).locales[1].catalogo.servicios.find((s) => s.id === "premium");
    expect((await mandar(enc1, [minutos("90")])).resultados[0]).toMatchObject({ aceptada: false, motivo: "Eso lo cambia solo el dueño." });
    expect(await premium()).not.toHaveProperty("minutos");
    expect((await mandar(dueno, [minutos("90")])).resultados[0].aceptada).toBe(true);
    expect((await mandar(dueno, [minutos("481")])).resultados[0]).toMatchObject({ aceptada: false, motivo: "Poné cuántos minutos tarda el lavado, de 1 a 480." });
    const deAntes = comando("editarServicio", { local: 1, servicio: "premium", datos: { nombre: "Premium", descripcion: "", precio: "60.000" } }, 1);
    expect((await mandar(dueno, [deAntes])).resultados[0].aceptada).toBe(true);
    expect(await premium()).toMatchObject({ precio: 60000, minutos: 90 });
  });
});
