import { describe, expect, it } from "vitest";

import { altaCliente } from "./acciones/alta-cliente";
import { aplicar, intentar, NO_CORRESPONDE, type Comando } from "./comandos";
import { ERROR_PATENTE } from "./patente";
import { nuevo } from "./pruebas/acciones";
import { autorizar, SOLO_EL_DUENO } from "./servidor/permisos";
import type { Estado } from "./tipos";

/** Alta de clientes desde la planilla (S6, Q1/L5): por teléfono y nombre; patente y modelo solo si vienen. */

const base = nuevo();
const alta = (datos: Parameters<typeof altaCliente>[1], id = "alta-1"): Comando => ({ id, tipo: "altaCliente", datos, hora: base.ahora, local: null });
const bien = (r: ReturnType<typeof altaCliente>): Estado => {
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
};
const delTelefono = (e: Estado, telefono: string) => e.clientes.filter((c) => c.telefono === telefono);

describe("altaCliente", () => {
  it("crea el cliente con el id del comando, el teléfono normalizado, el nombre y la patente", () => {
    const e = bien(altaCliente(base, { nombre: "  Cliente   Prueba ", telefono: "0351 15 555 0001", patente: "ab 123 cd" }, "alta-1"));
    expect(e.clientes).toHaveLength(base.clientes.length + 1);
    expect(e.clientes.at(-1)).toEqual({
      id: "alta-1", autos: ["AB123CD"], telefono: "3515550001", nombre: "Cliente Prueba",
      habitual: false, sinPromos: false, descuento: null, promoEn: null, nota: null,
    });
  });

  it("sin patente ni nombre: el cliente queda solo con el teléfono (la patente se pide al cargar el auto)", () => {
    const e = bien(altaCliente(base, { nombre: null, telefono: "3515550002" }, "alta-2"));
    expect(e.clientes.at(-1)).toMatchObject({ id: "alta-2", autos: [], telefono: "3515550002", nombre: null, nota: null });
  });

  it("el modelo se guarda en el cliente, prolijo", () => {
    const e = bien(altaCliente(base, { nombre: "Cliente Prueba", telefono: "3515550003", modelo: " Fiat   Mobi 953 " }, "alta-3"));
    expect(e.clientes.at(-1)).toMatchObject({ modelo: "Fiat Mobi 953", nota: null });
  });

  it("si el teléfono ya es de un cliente, le suma la patente y completa el nombre que falta, sin crear otro", () => {
    const sinNombre = bien(altaCliente(base, { nombre: null, telefono: "3515550004", patente: "AB123CD" }, "alta-4"));
    const e = bien(altaCliente(sinNombre, { nombre: "Cliente Prueba", telefono: "351 555 0004", patente: "AC 456 DE" }, "alta-5"));
    expect(delTelefono(e, "3515550004")).toEqual([expect.objectContaining({ id: "alta-4", nombre: "Cliente Prueba", autos: ["AB123CD", "AC456DE"] })]);
  });

  it("nunca pisa el nombre ni el modelo que ya tiene; el modelo que falta lo completa", () => {
    const conNombre = bien(altaCliente(base, { nombre: "Cliente Prueba", telefono: "3515550005", modelo: "Gol" }, "alta-6"));
    const e = bien(altaCliente(conNombre, { nombre: "Otro Nombre", telefono: "3515550005", patente: "AB123CD", modelo: "Ka" }, "alta-7"));
    expect(delTelefono(e, "3515550005")).toEqual([expect.objectContaining({ nombre: "Cliente Prueba", modelo: "Gol", autos: ["AB123CD"] })]);
    const sinModelo = bien(altaCliente(base, { nombre: "Cliente Prueba", telefono: "3515550010" }, "alta-9"));
    const conModelo = bien(altaCliente(sinModelo, { nombre: null, telefono: "3515550010", modelo: "Ka" }, "alta-10"));
    expect(delTelefono(conModelo, "3515550010")).toEqual([expect.objectContaining({ nombre: "Cliente Prueba", modelo: "Ka" })]);
    // Un cliente de la semilla, que ya tiene nombre.
    const conocido = base.clientes.find((c) => c.nombre)!;
    const r = intentar(base, alta({ nombre: "Otro Nombre", telefono: conocido.telefono }));
    expect(r).toEqual({ ok: false, motivo: NO_CORRESPONDE });
  });

  it("repetir la misma alta no cambia nada: no corresponde", () => {
    const una = aplicar(base, alta({ nombre: "Cliente Prueba", telefono: "3515550006", patente: "AB123CD" }));
    expect(intentar(una, alta({ nombre: "Cliente Prueba", telefono: "3515550006", patente: "AB123CD" }, "alta-otra"))).toEqual({ ok: false, motivo: NO_CORRESPONDE });
  });

  it("una patente que ya es de otro cliente no se le suma (cada auto es de una persona)", () => {
    const deOtro = base.clientes.find((c) => c.autos.length > 0)!;
    const e = bien(altaCliente(base, { nombre: "Cliente Prueba", telefono: "3515550007", patente: deOtro.autos[0] }, "alta-8"));
    expect(e.clientes.at(-1)).toMatchObject({ telefono: "3515550007", autos: [] });
    expect(e.clientes.filter((c) => c.autos.includes(deOtro.autos[0]))).toHaveLength(1);
  });

  it("un teléfono que no es un celular, una patente inválida o un modelo largo se rechazan y no cambian nada", () => {
    const malo = altaCliente(base, { nombre: "Cliente Prueba", telefono: "12345" }, "alta-x");
    expect(malo).toEqual({ ok: false, errores: { telefono: "Poné el celular con característica, por ejemplo 351 555 1234." } });
    expect(aplicar(base, alta({ nombre: "Cliente Prueba", telefono: "12345" }))).toBe(base);
    expect(altaCliente(base, { nombre: null, telefono: "3515550008", patente: "Q 7" }, "alta-x")).toEqual({ ok: false, errores: { patente: ERROR_PATENTE } });
    const largo = altaCliente(base, { nombre: null, telefono: "3515550008", modelo: "x".repeat(31) }, "alta-x");
    expect(largo.ok).toBe(false);
  });

  it("solo el dueño: el encargado de cualquier local no puede", () => {
    const c = alta({ nombre: "Cliente Prueba", telefono: "3515550009" });
    expect(autorizar("dueno", base, c)).toBeNull();
    expect(autorizar(1, base, c)).toBe(SOLO_EL_DUENO);
    expect(autorizar(2, base, c)).toBe(SOLO_EL_DUENO);
  });
});
