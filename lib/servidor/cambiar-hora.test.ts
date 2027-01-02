// Cambiar la hora de retiro (odd/tasks/cambiar-hora.md, S1 y S2), contra Postgres (PGlite): permisos y reaplicar igual.
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { NO_CORRESPONDE } from "@/lib/comandos";
import { SERVICIO_DETAILING } from "@/lib/detailing";
import { ERROR_HORA_OBLIGATORIA } from "@/lib/estimacion";
import { DIA, MINUTO, inicioDelDia } from "@/lib/formato";
import { ERROR_SALIDA } from "@/lib/salida";
import type { Estado } from "@/lib/tipos";
import { crearBaseDePrueba, crearUsuarioDePrueba, type BaseDePrueba } from "@/test/base-de-prueba";
import { accesoA, type Contexto } from "./acceso";
import { CADA_INSTANTANEA, FORMA_INVALIDA, cargarEstado, procesarComandos, traerEstado } from "./comandos";
import { instantaneas } from "./esquema";
import { DE_OTRO_LOCAL } from "./permisos";

let base: BaseDePrueba;
let dueno: Contexto;
let enc1: Contexto;
let enc2: Contexto;
const LUNES = Date.UTC(2026, 11, 7, 12);
/** El servidor recibe todo días después: lo hecho sin internet entra con su hora. */
const SERVIDOR = new Date(LUNES + 10 * DIA);
let numero = 0;
const comando = (tipo: string, datos: unknown, hora = LUNES) => {
  numero += 1;
  return { id: `00000000-0000-4000-8000-${String(numero).padStart(12, "0")}`, tipo, datos, hora: hora + numero * 1000 };
};
const auto = (cambio: object = {}) =>
  comando("cargarAuto", { patente: "CA111AA", telefono: "3515551234", servicio: "tradicional", local: 1, nombre: "Rita", salida: "18:00", colaManual: true, ...cambio });
const aLas = (dia: number, h: number, m = 0) => inicioDelDia(dia) + (h * 60 + m) * MINUTO;

beforeAll(async () => {
  base = await crearBaseDePrueba();
  const acceso = accesoA(base.db);
  const ctx = async (mail: string, perfil: Parameters<typeof crearUsuarioDePrueba>[2]) => (await acceso.contextoDe({ user: { id: await crearUsuarioDePrueba(base.db, mail, perfil) } }))!;
  dueno = await ctx("dueno@hora.test", { rol: "dueno", local: null });
  enc1 = await ctx("l1@hora.test", { rol: "encargado", local: 1 });
  enc2 = await ctx("l2@hora.test", { rol: "encargado", local: 2 });
});
afterAll(() => base.cerrar());
beforeEach(() => base.cliente.exec("DELETE FROM acciones; DELETE FROM instantaneas;"));

const mandar = async (ctx: Contexto, ...lote: ReturnType<typeof comando>[]) => (await procesarComandos(base.db, ctx, lote, SERVIDOR)).map((r) => r.motivo);
const ve = async (ctx: Contexto): Promise<Estado> => (await traerEstado(base.db, ctx, null))!.estado;
/** La foto sale de lo aplicado al aceptar; sin ella se reaplica todo desde cero: tiene que dar lo mismo. */
async function seReaplicaIgual() {
  await mandar(dueno, ...Array.from({ length: CADA_INSTANTANEA }, (_, i) => comando("agregarCuenta", { nombre: `Cuenta ${i}` }, LUNES + 5 * DIA)));
  const [foto] = await base.db.select().from(instantaneas);
  await base.cliente.exec("DELETE FROM instantaneas;");
  const { estado } = await cargarEstado(accesoA(base.db));
  expect(estado.fallidas).toBeUndefined();
  expect(JSON.parse(JSON.stringify(estado))).toEqual(foto.estado);
}

it("la cambian el encargado de ese local y el dueño; el del otro local no, y no cambia nada", async () => {
  const carga = auto();
  await mandar(enc1, carga);
  const [l] = (await ve(dueno)).lavados;
  const suyo = { lavadoId: carga.id };
  expect(await mandar(enc1, comando("cambiarHora", { ...suyo, salida: "15:00", esperaEnLocal: true }))).toEqual([null]);
  expect((await ve(enc1)).lavados).toEqual([{ ...l, salida: aLas(LUNES, 15), esperaEnLocal: true }]);
  const antes = await ve(dueno);
  expect(await mandar(enc2, comando("cambiarHora", { ...suyo, salida: "20:00" }))).toEqual([DE_OTRO_LOCAL]);
  expect((await ve(dueno)).lavados).toEqual(antes.lavados);
  expect((await ve(enc2)).lavados).toEqual([]);
  // Para el servidor ya pasó: entra igual, con la hora del día en que se hizo.
  expect(await mandar(dueno, comando("cambiarHora", { ...suyo, salida: "09:00" }, LUNES + DIA))).toEqual([null]);
  expect((await ve(dueno)).lavados).toEqual([{ ...l, salida: aLas(LUNES + DIA, 9) }]);
  await seReaplicaIgual();
});

it("sin internet: la carga y el cambio en el mismo envío; reenviado da lo mismo, y lo que no va se rechaza sin cambiar nada", async () => {
  const carga = auto();
  const cambio = comando("cambiarHora", { lavadoId: carga.id, salida: "19:30" });
  const detailing = auto({ patente: "CB222BB", telefono: "3515551235", servicio: SERVICIO_DETAILING });
  for (let i = 0; i < 2; i++) expect(await mandar(enc1, carga, cambio, detailing)).toEqual([null, null, null]);
  const antes = (await ve(dueno)).lavados;
  expect(antes[0]).toMatchObject({ id: carga.id, salida: aLas(LUNES, 19, 30) });
  const r = await mandar(enc1,
    comando("cambiarHora", { lavadoId: carga.id, salida: "" }),
    comando("cambiarHora", { lavadoId: carga.id, salida: "25:00" }),
    comando("cambiarHora", { lavadoId: carga.id, salida: "20:00", importe: 1 }),
    comando("cambiarHora", { lavadoId: detailing.id, salida: "20:00" }));
  expect(r).toEqual([ERROR_HORA_OBLIGATORIA, ERROR_SALIDA, FORMA_INVALIDA, NO_CORRESPONDE]);
  expect((await ve(dueno)).lavados).toEqual(antes);
  await seReaplicaIgual();
});
