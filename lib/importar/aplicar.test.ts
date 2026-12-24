import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { MINUTO } from "@/lib/formato";
import { accesoA, type Contexto } from "@/lib/servidor/acceso";
import { traerEstado } from "@/lib/servidor/comandos";
import { acciones } from "@/lib/servidor/esquema";
import { SOLO_EL_DUENO } from "@/lib/servidor/permisos";
import { horaDePared } from "@/lib/sincronizacion/reloj";
import { crearBaseDePrueba, crearUsuarioDePrueba, type BaseDePrueba } from "@/test/base-de-prueba";
import { comandosDeAlta, contextoDelDueno, idDeAlta, importarClientes, patentesDeOtro, simularAltas } from "./aplicar";
import type { DatosAltaCliente } from "@/lib/acciones/alta-cliente";

/** Importar la planilla contra Postgres (PGlite): idempotente y solo con el dueño (S6). */

let base: BaseDePrueba;
let enc1: Contexto;
const HORA = Date.UTC(2026, 11, 10, 12);
/** El reloj del servidor, días después de `HORA`: ningún comando de prueba queda «adelantado», sin importar la fecha de la máquina. */
const SERVIDOR = new Date(Date.UTC(2026, 11, 20));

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
  it("el id de cada alta sale del teléfono y de los datos: es un UUID, el mismo para los mismos datos y otro si cambian", () => {
    const [uno, dos] = CLIENTES;
    expect(idDeAlta(uno)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(idDeAlta(uno)).toBe(idDeAlta({ ...uno }));
    // El orden de las claves no cambia el id.
    expect(idDeAlta(uno)).toBe(idDeAlta({ modelo: uno.modelo, patente: uno.patente, telefono: uno.telefono, nombre: uno.nombre }));
    expect(idDeAlta(uno)).not.toBe(idDeAlta(dos));
    expect(idDeAlta(uno)).not.toBe(idDeAlta({ ...uno, nombre: "Cliente Corregido" }));
    expect(idDeAlta(uno)).not.toBe(idDeAlta({ ...uno, patente: undefined }));
    expect(comandosDeAlta(CLIENTES, HORA).map((c) => c.id)).toEqual(comandosDeAlta(CLIENTES, HORA + MINUTO).map((c) => c.id));
  });

  it("correrlo de nuevo con la planilla corregida aplica lo nuevo sin pisar lo que ya tiene el cliente", async () => {
    const dueno = await contextoDelDueno(base.db);
    await importarClientes(base.db, dueno, [{ nombre: null, telefono: "3515550001" }, { nombre: "Otra Prueba", telefono: "3515550002", modelo: "GOL" }], HORA, SERVIDOR);
    const corregida = [
      { nombre: "Cliente Prueba", telefono: "3515550001", patente: "AB123CD", modelo: "FIAT MOBI" },
      { nombre: "Otro Nombre", telefono: "3515550002", modelo: "FORD KA" },
    ];
    const r = await importarClientes(base.db, dueno, corregida, HORA + MINUTO, SERVIDOR);
    expect(r[0]).toMatchObject({ aceptada: true });
    const clientes = (await traerEstado(base.db, dueno, null))!.estado.clientes;
    expect(clientes).toEqual([
      expect.objectContaining({ telefono: "3515550001", nombre: "Cliente Prueba", autos: ["AB123CD"], modelo: "FIAT MOBI" }),
      // Lo que ya tenía (nombre y modelo) no se pisa.
      expect.objectContaining({ telefono: "3515550002", nombre: "Otra Prueba", autos: [], modelo: "GOL" }),
    ]);
  });

  it("cuenta las patentes que no se suman porque ya son de otro cliente: en la simulación (dentro de la planilla) y contra la base", async () => {
    const planilla: DatosAltaCliente[] = [
      { nombre: "Uno", telefono: "3515550001", patente: "AB123CD" },
      { nombre: "Dos", telefono: "3515550002", patente: "AB123CD" },
      { nombre: "Tres", telefono: "3515550003", patente: "AC456DE" },
    ];
    expect(patentesDeOtro(simularAltas(planilla), planilla)).toBe(1);

    const dueno = await contextoDelDueno(base.db);
    await importarClientes(base.db, dueno, [{ nombre: "Ya estaba", telefono: "3515550009", patente: "AC456DE" }], HORA, SERVIDOR);
    await importarClientes(base.db, dueno, planilla, HORA + MINUTO, SERVIDOR);
    expect(patentesDeOtro((await traerEstado(base.db, dueno, null))!.estado, planilla)).toBe(2);
    expect(patentesDeOtro(simularAltas([]), [])).toBe(0);
  });

  it("con el dueño, crea un cliente por teléfono; correrlo de nuevo no duplica nada", async () => {
    const dueno = await contextoDelDueno(base.db);
    const primera = await importarClientes(base.db, dueno, CLIENTES, HORA, SERVIDOR);
    expect(primera.map((r) => r.aceptada)).toEqual([true, true, true]);
    const estado = (await traerEstado(base.db, dueno, null))!.estado;
    expect(estado.clientes).toEqual([
      expect.objectContaining({ id: idDeAlta(CLIENTES[0]), telefono: "3515550001", nombre: "Cliente Prueba", autos: ["AB123CD"], modelo: "FIAT MOBI" }),
      expect.objectContaining({ telefono: "3515550002", nombre: "Otra Prueba", autos: [], modelo: "FORD KA 953" }),
      expect.objectContaining({ telefono: "3515550003", nombre: null, autos: [] }),
    ]);
    const filas = (await base.db.select().from(acciones)).length;

    const segunda = await importarClientes(base.db, dueno, CLIENTES, HORA + 60 * MINUTO, SERVIDOR);
    expect(segunda).toEqual(primera);
    expect((await base.db.select().from(acciones)).length).toBe(filas);
    expect((await traerEstado(base.db, dueno, null))!.estado).toEqual(estado);
  });

  it("un encargado no puede dar de alta clientes: quedan rechazados y no se crea ninguno", async () => {
    const r = await importarClientes(base.db, enc1, CLIENTES, HORA, SERVIDOR);
    expect(r.map((x) => [x.aceptada, x.motivo])).toEqual(CLIENTES.map(() => [false, SOLO_EL_DUENO]));
    expect((await traerEstado(base.db, enc1, null))!.estado.clientes).toEqual([]);
  });

  it("con la hora que manda el CLI (hora de pared de Córdoba) y el reloj del servidor por defecto, entra todo con esa hora; la hora UTC cruda (3 h adelante) entra con la del servidor", async () => {
    const dueno = await contextoDelDueno(base.db);
    // `scripts/importar-planilla.ts` manda `horaDePared(new Date())`.
    const hora = horaDePared(new Date());
    const r = await importarClientes(base.db, dueno, CLIENTES, hora);
    expect(r.map((x) => x.aceptada)).toEqual([true, true, true]);
    expect((await base.db.select().from(acciones)).map((f) => f.hora.getTime())).toEqual([hora, hora, hora]);
    // Córdoba es UTC−3: la hora UTC como hora de pared va 3 h adelante; el servidor la baja a la suya.
    const otros: DatosAltaCliente[] = [{ nombre: "Hora UTC", telefono: "3515550004" }];
    const antes = horaDePared(new Date());
    const [utc] = await importarClientes(base.db, dueno, otros, Date.now());
    const despues = horaDePared(new Date());
    expect(utc).toMatchObject({ aceptada: true, motivo: null });
    const fila = (await base.db.select().from(acciones)).find((f) => f.id === utc.id)!;
    expect(fila.hora.getTime()).toBeGreaterThanOrEqual(antes);
    expect(fila.hora.getTime()).toBeLessThanOrEqual(despues);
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
