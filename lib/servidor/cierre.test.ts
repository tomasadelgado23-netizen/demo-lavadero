import { asc } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { crearBaseDePrueba, crearUsuarioDePrueba, type BaseDePrueba } from "@/test/base-de-prueba";
import type { Estado } from "@/lib/tipos";
import { accesoA, type Contexto } from "./acceso";
import { atenderCierre, diaACerrar, idDelCierre } from "./cierre";
import { atenderComandos, atenderEstado } from "./comandos";
import { acciones } from "./esquema";
import { SOLO_EL_SISTEMA } from "./permisos";

/**
 * El cierre de las 21 (S5), sin HTTP, contra Postgres (PGlite): lo corre el
 * cron con su secreto, una sola vez por día, y ningún equipo lo puede mandar.
 */

const SECRETO = "secreto-del-cron";
const CON_SECRETO = `Bearer ${SECRETO}`;
/** 15 hs en Córdoba del 10/12 (hora de pared guardada como UTC, como `Estado.ahora`). */
const QUINCE = Date.UTC(2026, 11, 10, 15);
/** 21:05 en Córdoba del 10/12 es 00:05 UTC del 11/12. */
const A_LAS_21 = new Date(Date.UTC(2026, 11, 11, 0, 5));

let base: BaseDePrueba;
let dueno: Contexto;
let enc1: Contexto;
let numero = 0;
const nuevoId = () => `00000000-0000-4000-8000-${String(++numero).padStart(12, "0")}`;
const comando = (tipo: string, datos: unknown) => ({ id: nuevoId(), tipo, datos, hora: QUINCE + numero * 60_000 });
const auto = (patente: string, servicio: string) =>
  // Con hora de salida: una carga nueva sin hora no entra (hora de salida, S6).
  comando("cargarAuto", { patente, telefono: "0351 15 555 1234", servicio, local: 1, nombre: "Rita Benítez", salida: "18:00" });

const mandar = async (ctx: Contexto, comandos: unknown[]) => {
  const r = await atenderComandos(base.db, ctx, { comandos }, A_LAS_21);
  return { status: r.status, cuerpo: r.status === 200 ? ((await r.json()) as { resultados: { aceptada: boolean; motivo: string | null }[] }) : null };
};
const estadoDel = async (ctx: Contexto) => ((await (await atenderEstado(base.db, ctx, new URLSearchParams())).json()) as { estado: Estado }).estado;
const cron = (autorizacion: string | null, real = A_LAS_21, secreto: string | undefined = SECRETO) =>
  atenderCierre(() => base.db, autorizacion, secreto, real);
const filas = async () => base.db.select().from(acciones).orderBy(asc(acciones.seq));

beforeAll(async () => {
  base = await crearBaseDePrueba();
  const acceso = accesoA(base.db);
  dueno = (await acceso.contextoDe({ user: { id: await crearUsuarioDePrueba(base.db, "dueno@lavadero.test", { rol: "dueno", local: null }) } }))!;
  enc1 = (await acceso.contextoDe({ user: { id: await crearUsuarioDePrueba(base.db, "l1@lavadero.test", { rol: "encargado", local: 1 }) } }))!;
});

afterAll(async () => {
  await base.cerrar();
});

beforeEach(async () => {
  await base.cliente.exec("DELETE FROM acciones; DELETE FROM instantaneas;");
});

describe("GET /api/cron/cierre", () => {
  it("sin el secreto del cron es 401, no toca la base y no cierra nada", async () => {
    const pedirBase = vi.fn(() => base.db);
    for (const [autorizacion, secreto] of [
      [null, SECRETO],
      ["Bearer otro", SECRETO],
      [SECRETO, SECRETO],
      [`Bearer ${SECRETO} `, SECRETO],
      // Sin CRON_SECRET configurado no pasa nadie, ni con «Bearer » vacío.
      ["Bearer ", undefined],
      ["Bearer undefined", undefined],
      ["Bearer ", ""],
    ] as const) {
      const r = await atenderCierre(pedirBase, autorizacion, secreto, A_LAS_21);
      expect(r.status).toBe(401);
      expect(await r.json()).toEqual({ error: "No autorizado." });
    }
    expect(pedirBase).not.toHaveBeenCalled();
    expect(await filas()).toHaveLength(0);
  });

  it("con el secreto cierra el día: termina lo que quedó sin avisar a nadie (menos el detailing) y deja el resumen del dueño", async () => {
    await mandar(enc1, [auto("AB123CD", "tradicional"), auto("AC456DE", "detailing")]);
    const r = await cron(CON_SECRETO);
    expect(r.status).toBe(200);
    const cuerpo = (await r.json()) as { dia: string; aceptada: boolean; motivo: string | null; seq: number };
    expect(cuerpo).toMatchObject({ dia: "2026-12-10", aceptada: true, motivo: null });

    const e = await estadoDel(dueno);
    const lavado = e.lavados.find((l) => l.patente === "AB123CD")!;
    expect(lavado.listo).not.toBeNull();
    // Sin WhatsApp conectado (S7) no se hace como que se avisó.
    expect(lavado.avisado).toBe(false);
    expect(Object.values(e.locales[1].chats).flat()).toEqual([]);
    expect(e.lavados.find((l) => l.patente === "AC456DE")!.listo).toBeNull();
    expect(e.chatDueno).toHaveLength(1);
    expect(e.chatDueno[0].hora).toBe(Date.UTC(2026, 11, 10, 21));
    expect(e.ultimoCierre).toBe(Date.UTC(2026, 11, 10));

    const guardadas = await filas();
    expect(guardadas).toHaveLength(3);
    expect(guardadas.find((f) => f.tipo === "cerrarDia")).toMatchObject({ id: "cierre:2026-12-10", aceptada: true, local: null, usuarioId: "sistema" });
    // Si el WhatsApp manda queda guardado en el comando: volver a aplicarlo da lo mismo aunque después se conecte Kapso.
    expect(guardadas.find((f) => f.tipo === "cerrarDia")!.datos).toEqual({ dia: Date.UTC(2026, 11, 10), manda: false });
  });

  it("lo que llega después de las 21 y antes de que corra el cron no lo toca el cierre", async () => {
    await mandar(enc1, [auto("AB123CD", "tradicional"), { ...auto("AC456DE", "tradicional"), hora: Date.UTC(2026, 11, 10, 21, 10) }]);
    await cron(CON_SECRETO, new Date(Date.UTC(2026, 11, 11, 0, 30)));
    const e = await estadoDel(dueno);
    expect(e.lavados.find((l) => l.patente === "AB123CD")!.listo).not.toBeNull();
    expect(e.lavados.find((l) => l.patente === "AC456DE")!.listo).toBeNull();
    expect(e.chatDueno.map((m) => m.hora)).toEqual([Date.UTC(2026, 11, 10, 21)]);
  });

  it("un día que el cron no cerró se cierra al día siguiente, antes que ese, con su resumen", async () => {
    await cron(CON_SECRETO, new Date(Date.UTC(2026, 11, 10, 0, 5)));
    // El 10/12 el cron no corrió.
    const r = await cron(CON_SECRETO, new Date(Date.UTC(2026, 11, 12, 0, 5)));
    expect(await r.json()).toMatchObject({ dia: "2026-12-11", aceptada: true });
    expect((await filas()).map((f) => [f.id, f.aceptada])).toEqual([
      ["cierre:2026-12-09", true],
      ["cierre:2026-12-10", true],
      ["cierre:2026-12-11", true],
    ]);
    const e = await estadoDel(dueno);
    expect(e.chatDueno.map((m) => m.hora)).toEqual([Date.UTC(2026, 11, 9, 21), Date.UTC(2026, 11, 10, 21), Date.UTC(2026, 11, 11, 21)]);
    expect(e.ultimoCierre).toBe(Date.UTC(2026, 11, 11));
  });

  it("cierra como mucho los últimos 7 días", async () => {
    await cron(CON_SECRETO, new Date(Date.UTC(2026, 11, 1, 0, 5)));
    await cron(CON_SECRETO, new Date(Date.UTC(2026, 11, 12, 0, 5)));
    expect((await filas()).map((f) => f.id)).toEqual([
      "cierre:2026-11-30",
      "cierre:2026-12-05",
      "cierre:2026-12-06",
      "cierre:2026-12-07",
      "cierre:2026-12-08",
      "cierre:2026-12-09",
      "cierre:2026-12-10",
      "cierre:2026-12-11",
    ]);
  });

  it("dos veces el mismo día (o a la mañana siguiente) no cierra de nuevo: devuelve lo mismo", async () => {
    await mandar(enc1, [auto("AB123CD", "tradicional")]);
    const primero = await (await cron(CON_SECRETO)).json();
    const despues = await estadoDel(dueno);
    for (const real of [A_LAS_21, new Date(Date.UTC(2026, 11, 11, 2, 59)), new Date(Date.UTC(2026, 11, 11, 11))]) {
      const r = await cron(CON_SECRETO, real);
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual(primero);
    }
    expect(await estadoDel(dueno)).toEqual(despues);
    expect((await filas()).filter((f) => f.tipo === "cerrarDia")).toHaveLength(1);
  });

  it("al día siguiente a las 21 cierra ese día, una vez", async () => {
    await cron(CON_SECRETO);
    const r = await cron(CON_SECRETO, new Date(Date.UTC(2026, 11, 12, 0, 1)));
    expect(await r.json()).toMatchObject({ dia: "2026-12-11", aceptada: true });
    expect((await estadoDel(dueno)).chatDueno).toHaveLength(2);
    expect((await filas()).map((f) => f.id)).toEqual(["cierre:2026-12-10", "cierre:2026-12-11"]);
  });
});

describe("un equipo no puede mandar el cierre", () => {
  it("ni el dueño ni un encargado: queda rechazado y el estado no cambia", async () => {
    await mandar(enc1, [auto("AB123CD", "tradicional")]);
    const antes = await estadoDel(dueno);
    for (const ctx of [dueno, enc1]) {
      const { status, cuerpo } = await mandar(ctx, [comando("cerrarDia", { dia: Date.UTC(2026, 11, 10), manda: false })]);
      expect(status).toBe(200);
      expect(cuerpo!.resultados).toEqual([expect.objectContaining({ aceptada: false, motivo: SOLO_EL_SISTEMA })]);
    }
    expect(await estadoDel(dueno)).toEqual(antes);
    expect(antes.ultimoCierre).toBeUndefined();
  });

  it("con el id del cierre del día, el lote ni se lee (400) y el cierre de verdad sigue andando", async () => {
    const r = await mandar(dueno, [{ ...comando("cerrarDia", { dia: Date.UTC(2026, 11, 10), manda: false }), id: idDelCierre(Date.UTC(2026, 11, 10)) }]);
    expect(r.status).toBe(400);
    expect(await filas()).toHaveLength(0);
    expect(await (await cron(CON_SECRETO)).json()).toMatchObject({ aceptada: true });
  });
});

describe("qué día cierra", () => {
  it("desde las 21, el de hoy; antes, el de ayer", () => {
    expect(diaACerrar(Date.UTC(2026, 11, 10, 21))).toBe(Date.UTC(2026, 11, 10));
    expect(diaACerrar(Date.UTC(2026, 11, 10, 23, 59))).toBe(Date.UTC(2026, 11, 10));
    expect(diaACerrar(Date.UTC(2026, 11, 11, 0, 30))).toBe(Date.UTC(2026, 11, 10));
    expect(diaACerrar(Date.UTC(2026, 11, 11, 20, 59))).toBe(Date.UTC(2026, 11, 10));
  });
});
