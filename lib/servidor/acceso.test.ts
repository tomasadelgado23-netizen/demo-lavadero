import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  crearBaseDePrueba,
  crearUsuarioDePrueba,
  type BaseDePrueba,
} from "@/test/base-de-prueba";
import { AccesoDenegado, accesoA, type ComandoEntrante, type Contexto } from "./acceso";
import { acciones } from "./esquema";

/**
 * D2 contra Postgres de verdad, con dos encargados y el dueño sobre la misma
 * tabla: es la única forma de que un WHERE sin filtro de local se vea.
 */

let base: BaseDePrueba;
let acceso: ReturnType<typeof accesoA>;
let dueno: Contexto;
let enc1: Contexto;
let enc2: Contexto;

const comando = (id: string, local: 1 | 2 | null, tipo = "cargarAuto"): ComandoEntrante => ({
  id,
  tipo,
  datos: { patente: `P-${id}` },
  hora: new Date("2026-12-10T12:00:00Z"),
  local,
});

const contar = async () => (await base.db.select().from(acciones)).length;

beforeAll(async () => {
  base = await crearBaseDePrueba();
  acceso = accesoA(base.db);
  const idDueno = await crearUsuarioDePrueba(base.db, "dueno@lavadero.test", {
    rol: "dueno",
    local: null,
  });
  const id1 = await crearUsuarioDePrueba(base.db, "l1@lavadero.test", {
    rol: "encargado",
    local: 1,
  });
  const id2 = await crearUsuarioDePrueba(base.db, "l2@lavadero.test", {
    rol: "encargado",
    local: 2,
  });
  await crearUsuarioDePrueba(base.db, "sinperfil@lavadero.test");
  dueno = (await acceso.contextoDe({ user: { id: idDueno } }))!;
  enc1 = (await acceso.contextoDe({ user: { id: id1 } }))!;
  enc2 = (await acceso.contextoDe({ user: { id: id2 } }))!;
});

afterAll(async () => {
  await base.cerrar();
});

beforeEach(async () => {
  await base.cliente.exec("DELETE FROM acciones; DELETE FROM instantaneas;");
});

describe("contextoDe", () => {
  it("el rol sale de perfiles: dueño o el número de local", () => {
    expect(dueno).toMatchObject({ usuarioId: "usr_dueno@lavadero.test", rol: "dueno" });
    expect(enc1).toMatchObject({ usuarioId: "usr_l1@lavadero.test", rol: 1 });
    expect(enc2).toMatchObject({ usuarioId: "usr_l2@lavadero.test", rol: 2 });
  });

  it("un usuario sin perfil no tiene contexto", async () => {
    expect(await acceso.contextoDe({ user: { id: "usr_sinperfil@lavadero.test" } })).toBeNull();
  });

  it("sin sesión no hay contexto", async () => {
    expect(await acceso.contextoDe(null)).toBeNull();
  });
});

describe("guardarAccion", () => {
  it("reenviar el mismo id devuelve la fila existente y no inserta nada", async () => {
    const primera = await acceso.guardarAccion(enc1, comando("a1", 1));
    const segunda = await acceso.guardarAccion(enc1, {
      ...comando("a1", 1),
      datos: { patente: "OTRA" },
    });

    expect(segunda.seq).toBe(primera.seq);
    expect(segunda.datos).toEqual({ patente: "P-a1" });
    expect(await contar()).toBe(1);
  });

  it("el autor es el usuario de la sesión, no lo que diga el comando", async () => {
    const guardada = await acceso.guardarAccion(enc1, {
      ...comando("a1", 1),
      usuarioId: "usr_dueno@lavadero.test",
    } as ComandoEntrante);
    expect(guardada.usuarioId).toBe("usr_l1@lavadero.test");
  });

  it("guarda aceptada=true por defecto, o el veredicto que se le pase", async () => {
    const ok = await acceso.guardarAccion(enc1, comando("a1", 1));
    const rechazada = await acceso.guardarAccion(enc1, comando("a2", 1), {
      aceptada: false,
      motivo: "caja cerrada",
    });
    expect(ok).toMatchObject({ aceptada: true, motivo: null });
    expect(rechazada).toMatchObject({ aceptada: false, motivo: "caja cerrada" });
  });

  it("el encargado de L1 no puede escribir acciones de L2 y no se guarda nada", async () => {
    await expect(acceso.guardarAccion(enc1, comando("a1", 2))).rejects.toBeInstanceOf(
      AccesoDenegado,
    );
    expect(await contar()).toBe(0);
  });

  it("el encargado puede escribir acciones compartidas (local null), como clientes", async () => {
    const guardada = await acceso.guardarAccion(enc1, comando("c1", null, "altaCliente"));
    expect(guardada.local).toBeNull();
  });

  it("reenviar un id que ya existe en el otro local no lo filtra", async () => {
    await acceso.guardarAccion(enc2, comando("a1", 2));
    await expect(acceso.guardarAccion(enc1, comando("a1", 1))).rejects.toBeInstanceOf(
      AccesoDenegado,
    );
    expect(await contar()).toBe(1);
  });

  it("el dueño escribe en cualquier local", async () => {
    await acceso.guardarAccion(dueno, comando("a1", 1));
    await acceso.guardarAccion(dueno, comando("a2", 2));
    expect(await contar()).toBe(2);
  });
});

describe("accionesDesde", () => {
  beforeEach(async () => {
    await acceso.guardarAccion(enc1, comando("a1", 1));
    await acceso.guardarAccion(enc2, comando("a2", 2));
    await acceso.guardarAccion(enc1, comando("c1", null, "altaCliente"));
    await acceso.guardarAccion(enc2, comando("a3", 2));
    await acceso.guardarAccion(enc1, comando("a4", 1));
  });

  it("devuelve en orden de seq creciente y solo lo posterior al número pedido", async () => {
    const todas = await acceso.accionesDesde(dueno, 0);
    const seqs = todas.map((a) => a.seq);
    expect(seqs).toEqual([...seqs].sort((a, b) => a - b));
    expect(todas.map((a) => a.id)).toEqual(["a1", "a2", "c1", "a3", "a4"]);

    const desde = await acceso.accionesDesde(dueno, todas[2].seq);
    expect(desde.map((a) => a.id)).toEqual(["a3", "a4"]);
  });

  it("el dueño recibe las de los dos locales", async () => {
    const locales = new Set((await acceso.accionesDesde(dueno, 0)).map((a) => a.local));
    expect(locales).toEqual(new Set([1, 2, null]));
  });

  it("el encargado de L1 nunca recibe acciones de L2 (sí las compartidas)", async () => {
    expect((await acceso.accionesDesde(enc1, 0)).map((a) => a.id)).toEqual(["a1", "c1", "a4"]);
    expect((await acceso.accionesDesde(enc2, 0)).map((a) => a.id)).toEqual(["a2", "c1", "a3"]);
  });
});

describe("aceptadasPorId (solo el servidor)", () => {
  it("devuelve las aceptadas con esos ids, de los dos locales y en orden de seq; las rechazadas y los ids que no están, no", async () => {
    await acceso.guardarAccion(enc2, comando("b2", 2));
    await acceso.guardarAccion(enc1, comando("b1", 1));
    await acceso.guardarAccion(enc1, comando("r1", 1), { aceptada: false, motivo: "no" });
    await acceso.guardarAccion(enc1, comando("otra", 1));
    const filas = await acceso.aceptadasPorId(["b1", "r1", "b2", "no-esta"]);
    expect(filas.map((a) => [a.id, a.tipo, a.datos, a.local])).toEqual([
      ["b2", "cargarAuto", { patente: "P-b2" }, 2],
      ["b1", "cargarAuto", { patente: "P-b1" }, 1],
    ]);
    expect(filas[0].seq).toBeLessThan(filas[1].seq);
    expect(filas[0].hora).toEqual(new Date("2026-12-10T12:00:00Z"));
    expect(await acceso.aceptadasPorId([])).toEqual([]);
  });
});

describe("instantáneas", () => {
  it("sin instantáneas devuelve null", async () => {
    expect(await acceso.ultimaInstantanea()).toBeNull();
  });

  it("devuelve la de mayor seq", async () => {
    await acceso.guardarInstantanea(5, { autos: ["a"] });
    await acceso.guardarInstantanea(9, { autos: ["a", "b"] });
    await acceso.guardarInstantanea(7, { autos: [] });
    expect(await acceso.ultimaInstantanea()).toEqual({ seq: 9, estado: { autos: ["a", "b"] } });
  });
});
