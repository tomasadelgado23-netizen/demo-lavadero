import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Comando } from "@/lib/comandos";
import { colaVacia, type Cola } from "./cola";
import type { Guardado } from "./sincronizador";

/**
 * `guardadoIndexedDB` contra un IndexedDB de verdad (fake-indexeddb, revisión
 * T3): leer, fusionar y escribir en la misma transacción. Cada pestaña es una
 * instancia nueva del módulo (su propia conexión y sus ids conocidos) sobre la
 * misma base del equipo.
 */

let numero = 0;
const comando = (): Comando =>
  ({ id: `00000000-0000-4000-8000-${String(++numero).padStart(12, "0")}`, tipo: "agregarCuenta", datos: { nombre: `Cuenta ${numero}` }, hora: 0, local: null }) as Comando;
const con = (usuario: string, ...cs: Comando[]): Cola => ({ ...colaVacia(usuario), pendientes: cs.map((c) => ({ comando: c })) });
const ids = (c: Cola | null) => c?.pendientes.map((p) => p.comando.id) ?? null;

async function pestana(): Promise<Guardado> {
  vi.resetModules();
  return (await import("./indexeddb")).guardadoIndexedDB;
}

beforeEach(() => {
  // Un equipo nuevo en cada test.
  globalThis.indexedDB = new IDBFactory();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("guardadoIndexedDB", () => {
  it("lo guardado se lee igual desde otra pestaña (sobrevive a cerrar la pestaña)", async () => {
    const a = await pestana();
    const x = comando();
    await a.guardar(con("usr-1", x));
    const b = await pestana();
    expect(await b.leer()).toEqual(con("usr-1", x));
  });

  it("dos pestañas del mismo usuario: ninguna pisa lo pendiente de la otra", async () => {
    const a = await pestana();
    const b = await pestana();
    const enA = comando();
    const enB = comando();
    await a.guardar(con("usr-1", enA));
    await b.guardar(con("usr-1", enB));
    expect(ids(await a.leer())).toEqual([enB.id, enA.id]);
    // Las dos a la vez: IndexedDB hace las transacciones de a una y ninguna se pierde.
    const otroA = comando();
    const otroB = comando();
    await Promise.all([a.guardar(con("usr-1", enA, otroA)), b.guardar(con("usr-1", enB, otroB))]);
    expect(ids(await a.leer())?.sort()).toEqual([enA.id, otroA.id, enB.id, otroB.id].sort());
  });

  it("lo que una pestaña confirmó y sacó no vuelve; lo de la otra se queda", async () => {
    const a = await pestana();
    const b = await pestana();
    const enA = comando();
    const enB = comando();
    await a.guardar(con("usr-1", enA));
    await b.guardar(con("usr-1", enB));
    await a.guardar(con("usr-1"));
    expect(ids(await b.leer())).toEqual([enB.id]);
  });

  it("la cola de otro usuario no se mezcla: la reemplaza", async () => {
    const a = await pestana();
    await a.guardar(con("usr-1", comando()));
    const b = await pestana();
    await b.guardar(con("usr-2"));
    expect(await a.leer()).toEqual(con("usr-2"));
  });

  it("borrar deja el equipo vacío", async () => {
    const a = await pestana();
    await a.guardar(con("usr-1", comando()));
    await a.borrar();
    expect(await (await pestana()).leer()).toBeNull();
  });

  it("si borrar falla al salir, lo del que salió no revive cuando la misma pestaña vuelve a escribir (revisión T4)", async () => {
    const a = await pestana();
    const x = comando();
    await a.guardar(con("usr-1", x));
    vi.spyOn(IDBObjectStore.prototype, "delete").mockImplementationOnce(() => {
      throw new DOMException("No se pudo borrar.", "UnknownError");
    });
    await expect(a.borrar()).rejects.toThrow("No se pudo borrar.");
    // Vuelve a entrar el mismo usuario en esta pestaña: su cola nueva está vacía.
    await a.guardar(con("usr-1"));
    expect(ids(await a.leer())).toEqual([]);
  });
});
