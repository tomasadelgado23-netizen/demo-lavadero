// Sueldos en Caja (odd/tasks/sueldos.md), S5 y S6, contra Postgres (PGlite).
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cierreDelDia } from "@/lib/consultas/caja";
import { finanzas } from "@/lib/finanzas";
import type { Estado } from "@/lib/tipos";
import { crearBaseDePrueba, crearUsuarioDePrueba, type BaseDePrueba } from "@/test/base-de-prueba";
import { accesoA, type Contexto } from "./acceso";
import { FORMA_INVALIDA, estadoInicial, procesarComandos, traerEstado } from "./comandos";
import { DE_OTRO_LOCAL, NO_EXISTE } from "./permisos";

let base: BaseDePrueba;
let dueno: Contexto;
let enc1: Contexto;
let enc2: Contexto;
const HORA = Date.UTC(2026, 11, 10, 12);
let numero = 0;
const comando = (tipo: string, datos: unknown) => ({ id: `00000000-0000-4000-8000-${String(++numero).padStart(12, "0")}`, tipo, datos, hora: HORA + numero * 60_000 });
const mandar = (ctx: Contexto, ...lote: ReturnType<typeof comando>[]) => procesarComandos(base.db, ctx, lote, new Date(Date.UTC(2026, 11, 20)));
const estadoDe = async (ctx: Contexto) => (await traerEstado(base.db, ctx, null))!.estado;
const SUELDO = { empleado: "Nahuel", pago: "semana", monto: "15.000", detalle: "44 horas", medio: "efectivo" };

beforeAll(async () => {
  base = await crearBaseDePrueba();
  const acceso = accesoA(base.db);
  const contexto = async (mail: string, perfil: Parameters<typeof crearUsuarioDePrueba>[2]) => (await acceso.contextoDe({ user: { id: await crearUsuarioDePrueba(base.db, mail, perfil) } })) as Contexto;
  dueno = await contexto("dueno@lavadero.test", { rol: "dueno", local: null });
  enc1 = await contexto("l1@lavadero.test", { rol: "encargado", local: 1 });
  enc2 = await contexto("l2@lavadero.test", { rol: "encargado", local: 2 });
});
afterAll(() => base.cerrar());
beforeEach(async () => {
  await base.cliente.exec("DELETE FROM acciones; DELETE FROM instantaneas;");
});

describe("quién ve y toca un sueldo", () => {
  it("el encargado paga, corrige y anula los de su local, y no ve ni toca los del otro", async () => {
    const [uno, dos] = [comando("pagarSueldo", { local: 1, ...SUELDO }), comando("pagarSueldo", { local: 2, ...SUELDO, empleado: "Ana" })];
    expect((await mandar(enc1, uno))[0]).toMatchObject({ aceptada: true });
    expect((await mandar(enc2, dos))[0]).toMatchObject({ aceptada: true });
    const antes = await estadoDe(dueno);
    expect(antes.gastos.map((g) => g.id)).toEqual([uno.id, dos.id]);

    const ajenos = await mandar(enc1, comando("pagarSueldo", { local: 2, ...SUELDO }), comando("editarSueldo", { sueldoId: dos.id, datos: SUELDO }), comando("anularGasto", { gastoId: dos.id }));
    expect(ajenos.map((r) => r.motivo)).toEqual([DE_OTRO_LOCAL, DE_OTRO_LOCAL, DE_OTRO_LOCAL]);
    expect(await estadoDe(dueno)).toEqual(antes);
    expect(JSON.stringify(await estadoDe(enc1))).not.toContain("Ana");

    await mandar(enc1, comando("editarSueldo", { sueldoId: uno.id, datos: { ...SUELDO, monto: "16.000" } }));
    expect((await estadoDe(enc1)).gastos).toMatchObject([{ id: uno.id, local: 1, monto: 16000 }]);
    expect((await mandar(enc1, comando("anularGasto", { gastoId: uno.id })))[0].aceptada).toBe(true);
    expect((await estadoDe(enc1)).gastos).toEqual([]);
  });

  it("lo que no tiene la forma no entra: los dos locales, otro medio, otro pago, un campo de más o un gasto como sueldo", async () => {
    const gasto = comando("cargarGasto", { local: 1, concepto: "Agua", monto: "1500", medio: "efectivo", categoria: "otro" });
    await mandar(dueno, gasto);
    const antes = await estadoDe(dueno);
    const malos = [{ local: "ambos" }, { medio: "credito" }, { pago: "mes" }, { concepto: "x" }, { empleado: 3 }].map((x) => comando("pagarSueldo", { local: 1, ...SUELDO, ...x }));
    const r = await mandar(dueno, ...malos, comando("editarSueldo", { sueldoId: gasto.id, datos: { ...SUELDO, local: 1 } }), comando("editarSueldo", { sueldoId: gasto.id, datos: SUELDO }));
    expect(r.map((x) => x.motivo)).toEqual([...malos.map(() => FORMA_INVALIDA), FORMA_INVALIDA, NO_EXISTE]);
    expect(await estadoDe(dueno)).toEqual(antes);
  });

  it("un equipo con la versión anterior no puede corregirlo como gasto, y sí anularlo", async () => {
    const pago = comando("pagarSueldo", { local: 1, ...SUELDO });
    await mandar(enc1, pago);
    const viejo = { local: 1, concepto: "Sueldo de Nahuel", monto: "20000", medio: "credito", categoria: "personal", tipo: "diario" };
    const [editar, anular] = await mandar(enc1, comando("editarGasto", { gastoId: pago.id, datos: viejo }), comando("anularGasto", { gastoId: pago.id }));
    expect(editar.motivo).toMatch(/Es un sueldo/);
    expect(anular.aceptada).toBe(true);
  });
});

describe("lo guardado se reaplica igual (S6)", () => {
  /** Guarda acciones ya aceptadas tal cual estaban, sin pasar por las reglas de hoy. */
  async function yaGuardadas(...cs: ReturnType<typeof comando>[]) {
    for (const c of cs) await accesoA(base.db).guardarAccion(dueno, { ...c, hora: new Date(c.hora), local: 1 }, { aceptada: true, motivo: null });
  }

  it("los gastos «Personal» de antes siguen siendo gastos, idénticos", async () => {
    const adelanto = comando("cargarGasto", { local: 1, concepto: "Adelanto Nahuel", monto: "20.000", medio: "efectivo", categoria: "personal", tipo: "fijo" });
    const sinTipo = comando("cargarGasto", { local: 1, concepto: "Sueldo Brian", monto: "45.000", medio: "transferencia", categoria: "personal" });
    const anulado = comando("cargarGasto", { local: 1, concepto: "Error", monto: "1", medio: "efectivo", categoria: "personal" });
    const corregido = comando("editarGasto", { gastoId: adelanto.id, datos: { local: 1, concepto: "Adelanto Nahuel", monto: "25.000", medio: "efectivo", categoria: "personal" } });
    await yaGuardadas(adelanto, sinTipo, anulado, corregido, comando("anularGasto", { gastoId: anulado.id }), comando("cerrarDia", { dia: Date.UTC(2026, 11, 10), manda: true }));

    const e = await estadoDe(dueno);
    expect(e.fallidas).toBeUndefined();
    expect(e.gastos).toEqual([
      { id: adelanto.id, local: 1, concepto: "Adelanto Nahuel", monto: 25000, medio: "efectivo", categoria: "personal", tipo: "fijo", hora: adelanto.hora },
      { id: sinTipo.id, local: 1, concepto: "Sueldo Brian", monto: 45000, medio: "transferencia", categoria: "personal", tipo: "diario", hora: sinTipo.hora },
    ]);
    expect(cierreDelDia(e).locales[0]).toMatchObject({ gastos: 70000, sueldos: 0, enCaja: -25000 });
    expect(cierreDelDia(e).locales[0].porCategoria.personal).toBe(70000);
    expect(finanzas(e, 1, "hoy")).toMatchObject({ gastos: 70000, sueldos: 0, ganancia: -70000 });
    // El resumen guardado aquel día no cambia de texto.
    expect(e.chatDueno).toHaveLength(1);
    expect(e.chatDueno[0].texto).not.toMatch(/Sueldos/);
  });

  it("los sueldos dan el mismo estado reaplicados desde cero o encima de una instantánea vieja, y reenviarlos no paga dos veces", async () => {
    const [uno, dos] = [comando("pagarSueldo", { local: 1, ...SUELDO }), comando("pagarSueldo", { local: 1, ...SUELDO, empleado: "Brian", medio: "transferencia" })];
    const lote = [uno, dos, comando("editarSueldo", { sueldoId: uno.id, datos: { ...SUELDO, monto: "16.000" } }), comando("anularGasto", { gastoId: dos.id })];
    // La foto de antes de que existieran los sueldos.
    const foto: Estado = { ...estadoInicial(), ahora: HORA };
    await accesoA(base.db).guardarInstantanea(0, foto);
    const primera = await mandar(enc1, ...lote);
    expect(primera.every((r) => r.aceptada)).toBe(true);
    expect(await mandar(enc1, ...lote)).toEqual(primera);
    const conFoto = await estadoDe(dueno);
    await base.cliente.exec("DELETE FROM instantaneas;");
    const desdeCero = await estadoDe(dueno);
    expect(desdeCero).toEqual(conFoto);
    expect(desdeCero.gastos).toEqual([
      { id: uno.id, local: 1, concepto: "Sueldo de Nahuel", monto: 16000, medio: "efectivo", categoria: "personal", tipo: "diario", hora: uno.hora, sueldo: { empleado: "Nahuel", pago: "semana", detalle: "44 horas" } },
    ]);
    expect(cierreDelDia(desdeCero).locales[0]).toMatchObject({ gastos: 0, sueldos: 16000, enCaja: -16000 });
  });
});
