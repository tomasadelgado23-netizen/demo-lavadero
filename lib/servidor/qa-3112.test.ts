// Arreglos de la revisión completa (odd/tasks/qa-3112.md), contra Postgres (PGlite): S1 y S5 se reaplican igual.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MINUTO } from "@/lib/formato";
import type { Estado, LocalId } from "@/lib/tipos";
import { crearBaseDePrueba, crearUsuarioDePrueba, type BaseDePrueba } from "@/test/base-de-prueba";
import { accesoA, type Contexto } from "./acceso";
import { CADA_INSTANTANEA, cargarEstado, procesarComandos, traerEstado } from "./comandos";
import { instantaneas } from "./esquema";

let base: BaseDePrueba;
let dueno: Contexto;
let enc1: Contexto;
let enc2: Contexto;
const LUNES = Date.UTC(2026, 11, 7, 12);
const DIA = 24 * 60 * MINUTO;
const SERVIDOR = new Date(Date.UTC(2026, 11, 20));
let numero = 0;
const comando = (tipo: string, datos: unknown, hora = LUNES) => {
  numero += 1;
  return { id: `00000000-0000-4000-8000-${String(numero).padStart(12, "0")}`, tipo, datos, hora: hora + numero * 1000 };
};
const auto = (local: LocalId, hora = LUNES, cambio: object = {}) =>
  comando("cargarAuto", { patente: "CA111AA", telefono: "3515551234", servicio: "tradicional", local, nombre: "Rita", salida: "18:00", colaManual: true, ...cambio }, hora);

beforeAll(async () => {
  base = await crearBaseDePrueba();
  const acceso = accesoA(base.db);
  const ctx = async (mail: string, perfil: Parameters<typeof crearUsuarioDePrueba>[2]) => (await acceso.contextoDe({ user: { id: await crearUsuarioDePrueba(base.db, mail, perfil) } }))!;
  dueno = await ctx("dueno@lavadero.test", { rol: "dueno", local: null });
  enc1 = await ctx("l1@lavadero.test", { rol: "encargado", local: 1 });
  enc2 = await ctx("l2@lavadero.test", { rol: "encargado", local: 2 });
});
afterAll(() => base.cerrar());
beforeEach(() => base.cliente.exec("DELETE FROM acciones; DELETE FROM instantaneas;"));

const mandar = (ctx: Contexto, ...lote: ReturnType<typeof comando>[]) => procesarComandos(base.db, ctx, lote, SERVIDOR);
const ve = async (ctx: Contexto): Promise<Estado> => (await traerEstado(base.db, ctx, null))!.estado;
/** La foto se arma con lo que se fue aplicando al aceptar; sin ella, se reaplica todo desde cero: tiene que dar lo mismo. */
async function seReaplicaIgual() {
  const faltan = CADA_INSTANTANEA;
  await mandar(dueno, ...Array.from({ length: faltan }, (_, i) => comando("agregarCuenta", { nombre: `Cuenta ${i}` }, LUNES + 5 * DIA)));
  const [foto] = await base.db.select().from(instantaneas);
  await base.cliente.exec("DELETE FROM instantaneas;");
  const { estado } = await cargarEstado(accesoA(base.db));
  expect(estado.fallidas).toBeUndefined();
  expect(JSON.parse(JSON.stringify(estado))).toEqual(foto.estado);
}

describe("S1: el auto olvidado en espera en el otro local", () => {
  it("sin internet se cargó, lavó y cobró en el 1: entra todo, el del 2 queda anulado y cada uno ve solo lo suyo", async () => {
    const olvidado = auto(2);
    await mandar(enc2, olvidado);
    const nuevo = auto(1, LUNES + DIA);
    const del1 = ["pasarALavado", "pasarASecado"].map((tipo) => comando(tipo, { lavadoId: nuevo.id }, LUNES + DIA));
    const listo = comando("marcarListo", { lavadoId: nuevo.id, avisar: false }, LUNES + DIA);
    const cobro = comando("cobrar", { lavadoId: nuevo.id, medio: "efectivo" }, LUNES + DIA);
    const r = await mandar(enc1, nuevo, ...del1, listo, cobro);
    expect(r.map((x) => x.motivo)).toEqual([null, null, null, null, null]);

    const todo = await ve(dueno);
    expect(todo.lavados.map((l) => [l.id, l.local, l.cobro?.medio])).toEqual([[nuevo.id, 1, "efectivo"]]);
    expect(todo.anulados).toMatchObject([{ id: olvidado.id, local: 2, anulado: { hora: nuevo.hora, motivo: "Se cargó en Local 1" } }]);
    const uno = await ve(enc1);
    expect(uno.anulados).toEqual([]);
    expect(JSON.stringify(uno)).not.toContain(`"id":"${olvidado.id}"`);
    const dos = await ve(enc2);
    expect(dos.lavados).toEqual([]);
    expect(dos.anulados?.map((l) => l.id)).toEqual([olvidado.id]);
    // Lo que llegue tarde del 2 sobre ese auto no lo revive.
    const [tarde] = await mandar(enc2, comando("pasarALavado", { lavadoId: olvidado.id }, LUNES + DIA));
    expect(tarde.aceptada).toBe(false);
    await seReaplicaIgual();
  });

  it("una carga de ayer que llega tarde no saca de la espera al que llegó hoy al otro local, y no se pierde su cobro", async () => {
    const hoy = auto(2, LUNES + DIA);
    await mandar(enc2, hoy);
    const ayer = auto(1);
    const suyo = { lavadoId: ayer.id };
    const r = await mandar(enc1, ayer, comando("pasarALavado", suyo), comando("pasarASecado", suyo), comando("marcarListo", { ...suyo, avisar: false }), comando("cobrar", { ...suyo, medio: "efectivo" }));
    expect(r.map((x) => x.motivo)).toEqual([null, null, null, null, null]);
    const todo = await ve(dueno);
    expect(todo.anulados ?? []).toEqual([]);
    expect(todo.lavados.map((l) => [l.local, l.esperando ?? false, l.cobro?.medio])).toEqual([[2, true, undefined], [1, false, "efectivo"]]);
    await seReaplicaIgual();
  });

  it("si en el otro se está lavando, se rechaza y no cambia nada; el rechazo no se reaplica aunque después entraría", async () => {
    const enDos = auto(2);
    await mandar(enc2, enDos, comando("pasarALavado", { lavadoId: enDos.id }));
    const antes = await ve(dueno);
    const [r] = await mandar(enc1, auto(1, LUNES + DIA));
    expect(r).toMatchObject({ aceptada: false, motivo: "Ese auto ya está adentro, en Local 2." });
    expect(await ve(dueno)).toEqual(antes);
    await mandar(enc2, comando("volverEtapa", { lavadoId: enDos.id, aCola: true }, LUNES + DIA));
    expect((await ve(dueno)).lavados.map((l) => l.id)).toEqual([enDos.id]);
    await seReaplicaIgual();
  });
});

it("S5: los adicionales de un auto con un servicio que ya no se ofrece cambian, y se reaplican igual", async () => {
  const carga = auto(1, LUNES, { extras: ["motor"] });
  const sacar = [comando("ofrecerServicio", { local: 1, servicio: "tradicional", ofrecer: false }), comando("ofrecerServicio", { local: 1, servicio: "premium", ofrecer: false }), comando("ofrecerAdicional", { local: 1, extra: "motor", ofrecer: false })];
  await mandar(dueno, carga, ...sacar);
  const [otro, suyo] = await mandar(enc1,
    comando("cambiarServicio", { lavadoId: carga.id, servicio: "premium", extras: [] }),
    comando("cambiarServicio", { lavadoId: carga.id, servicio: "tradicional", extras: ["motor", "chasis"] }));
  expect(otro).toMatchObject({ aceptada: false, motivo: "Ese servicio no se ofrece en Local 1." });
  expect(suyo.motivo).toBeNull();
  const catalogo = (await ve(dueno)).locales[1].catalogo;
  const precio = [...catalogo.servicios, ...catalogo.extras].filter((x) => ["tradicional", "motor", "chasis"].includes(x.id)).reduce((t, x) => t + x.precio, 0);
  expect((await ve(dueno)).lavados[0]).toMatchObject({ servicio: "tradicional", extras: ["motor", "chasis"], importe: precio });
  await seReaplicaIgual();
});
