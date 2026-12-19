import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { MINUTO } from "@/lib/formato";
import { accesoA, type Contexto } from "@/lib/servidor/acceso";
import { traerEstado } from "@/lib/servidor/comandos";
import { acciones } from "@/lib/servidor/esquema";
import { SOLO_EL_DUENO } from "@/lib/servidor/permisos";
import { crearBaseDePrueba, crearUsuarioDePrueba, type BaseDePrueba } from "@/test/base-de-prueba";
import { comandosDeAlta, contextoDelDueno, idDeAlta, importarClientes } from "./aplicar";
import type { DatosAltaCliente } from "@/lib/acciones/alta-cliente";

/** Importar la planilla contra Postgres (PGlite): idempotente y solo con el dueño (S6). */

let base: BaseDePrueba;
let enc1: Contexto;
const HORA = Date.UTC(2026, 11, 10, 12);

const CLIENTES: DatosAltaCliente[] = [
  { nombre: "Cliente Prueba", telefono: "3515550001", patente: "AB123CD", modelo: "FIAT MOBI" },
  { nombre: "Otra Prueba", telefono: "3515550002", modelo: "FORD KA 953" },
  { nombre: null, telefono: "3515550003" },
];

beforeAll(async () => {
  base = await crearBaseDePrueba();
  await crearUsuarioDePrueba(base.db, "dueno@lavadero.test", { rol: "dueno", local: null });
  const l1 = await crearUsuarioDePrueba(base.db, "l1@lavadero.test", { rol: "encargado", local: 1 });
  enc1 = (await accesoA(base.db).contextoDe({ user: { id: l1 } }))!;
});

afterAll(async () => {
  await base.cerrar();
});

beforeEach(async () => {
  await base.cliente.exec("DELETE FROM acciones; DELETE FROM instantaneas;");
});

describe("importar los clientes de la planilla", () => {
  it("el id de cada alta sale del teléfono: es un UUID y siempre el mismo", () => {
    expect(idDeAlta("3515550001")).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(idDeAlta("3515550001")).toBe(idDeAlta("3515550001"));
    expect(idDeAlta("3515550001")).not.toBe(idDeAlta("3515550002"));
    expect(comandosDeAlta(CLIENTES, HORA).map((c) => c.id)).toEqual(comandosDeAlta(CLIENTES, HORA + MINUTO).map((c) => c.id));
  });

  it("con el dueño, crea un cliente por teléfono; correrlo de nuevo no duplica nada", async () => {
    const dueno = await contextoDelDueno(base.db);
    const primera = await importarClientes(base.db, dueno, CLIENTES, HORA);
    expect(primera.map((r) => r.aceptada)).toEqual([true, true, true]);
    const estado = (await traerEstado(base.db, dueno, null))!.estado;
    expect(estado.clientes).toEqual([
      expect.objectContaining({ id: idDeAlta("3515550001"), telefono: "3515550001", nombre: "Cliente Prueba", autos: ["AB123CD"], modelo: "FIAT MOBI" }),
      expect.objectContaining({ telefono: "3515550002", nombre: "Otra Prueba", autos: [], modelo: "FORD KA 953" }),
      expect.objectContaining({ telefono: "3515550003", nombre: null, autos: [] }),
    ]);
    const filas = (await base.db.select().from(acciones)).length;

    const segunda = await importarClientes(base.db, dueno, CLIENTES, HORA + 60 * MINUTO);
    expect(segunda).toEqual(primera);
    expect((await base.db.select().from(acciones)).length).toBe(filas);
    expect((await traerEstado(base.db, dueno, null))!.estado).toEqual(estado);
  });

  it("un encargado no puede dar de alta clientes: quedan rechazados y no se crea ninguno", async () => {
    const r = await importarClientes(base.db, enc1, CLIENTES, HORA);
    expect(r.map((x) => [x.aceptada, x.motivo])).toEqual(CLIENTES.map(() => [false, SOLO_EL_DUENO]));
    expect((await traerEstado(base.db, enc1, null))!.estado.clientes).toEqual([]);
  });

  it("sin un usuario dueño en la base, no hay con quién importar", async () => {
    const vacia = await crearBaseDePrueba();
    try {
      await expect(contextoDelDueno(vacia.db)).rejects.toThrow("No hay un usuario dueño");
    } finally {
      await vacia.cerrar();
    }
  });
});
