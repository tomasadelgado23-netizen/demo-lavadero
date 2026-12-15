import { describe, expect, it } from "vitest";
import { cargarAuto, marcarListo } from "./acciones";
import { delLocal } from "./cambios";
import { chatDe, clientesDormidos, ultimoLavado } from "./consultas";
import { HOY, nuevo, DATOS, cargar } from "./pruebas/acciones";

describe("semilla (spec §3)", () => {
  it("tiene 40 clientes, 9 que no vienen hace más de 30 días y 25 autos hoy entre los dos locales", () => {
    const e = nuevo();
    expect(e.clientes).toHaveLength(40);
    expect(e.clientes.map((c) => c.autos[0])).toHaveLength(40);
    expect(clientesDormidos(e)).toHaveLength(9);
    const hoy = e.lavados.filter((l) => l.entro >= HOY);
    expect(hoy).toHaveLength(25);
    expect(new Set(hoy.map((l) => l.local))).toEqual(new Set([1, 2]));
    expect(hoy.some((l) => l.listo === null)).toBe(true);
    expect(e.lavados.every((l) => l.entro <= e.ahora && (l.listo ?? 0) <= e.ahora)).toBe(true);
  });

  it("es siempre la misma para la misma fecha", () => {
    expect(nuevo()).toEqual(nuevo());
  });
});

describe("cargarAuto", () => {
  it("crea al cliente con la patente y el teléfono normalizados", () => {
    const { e, lavado } = cargar(nuevo());
    const cliente = e.clientes.find((c) => c.id === lavado.clienteId);
    expect(cliente).toMatchObject({ autos: ["AB123CD"], telefono: "3515551234" });
    expect(lavado).toMatchObject({ local: 2, servicio: "tradicional", importe: 30000, listo: null });
    expect(e.clientes).toHaveLength(41);
    expect(delLocal(e, 2).clienteActivo).toBe(lavado.clienteId);
    expect(delLocal(e, 1).clienteActivo).toBeNull();
  });

  it("no duplica a un cliente que vuelve y actualiza su teléfono", () => {
    const base = nuevo();
    const dormido = clientesDormidos(base)[0].cliente;
    const { e } = cargar(base, { ...DATOS, patente: dormido.autos[0] });
    expect(e.clientes).toHaveLength(40);
    expect(e.clientes.find((c) => c.id === dormido.id)?.telefono).toBe("3515551234");
  });

  it("dice qué falta en cada campo y no carga nada", () => {
    const r = cargarAuto(nuevo(), { patente: " ", telefono: "123", servicio: null, local: 1 });
    expect(r).toMatchObject({ ok: false });
    if (!r.ok) expect(Object.keys(r.errores).sort()).toEqual(["nombre", "patente", "servicio", "telefono"]);
  });

  // Desde la revisión del 14/12 (S1) todas dicen lo mismo: el formato que sí se carga.
  it.each(["QA-004!!", "ABCDEFGHIJKLMNO", "Q 7", "AB 1", "1234567", "ABCDEFG", "QA 004 A"])(
    "con la patente %j no carga y dice por qué (bug QA 3)",
    (patente) => {
      const r = cargarAuto(nuevo(), { ...DATOS, patente });
      expect(r).toEqual({ ok: false, errores: { patente: "La patente tiene que ser como AAA 000 o AA 000 AA." } });
    },
  );

  it("el nombre queda en la ficha; cuando vuelve, vacío no borra el que tenía", () => {
    const r = cargarAuto(nuevo(), { ...DATOS, nombre: "  Jorge Paz " });
    if (!r.ok) throw new Error("no cargó");
    const cliente = r.estado.clientes.find((c) => c.telefono === "3515551234");
    expect(cliente?.nombre).toBe("Jorge Paz");
    const conNombre = { ...r.estado, lavados: r.estado.lavados.map((l) => ({ ...l, listo: l.listo ?? r.estado.ahora })) };
    const vuelve = cargarAuto(conNombre, { ...DATOS, nombre: "" });
    if (!vuelve.ok) throw new Error("no cargó");
    expect(vuelve.estado.clientes.find((c) => c.id === cliente?.id)?.nombre).toBe("Jorge Paz");
  });

  it("no deja cargar dos veces un auto que está adentro", () => {
    const { e } = cargar(nuevo());
    const r = cargarAuto(e, DATOS);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores.patente).toContain("Local 2");
  });
});

describe("marcarListo", () => {
  it("manda el WhatsApp con local e importe, sin foto, y actualiza el último lavado", () => {
    const { e, lavado } = cargar(nuevo());
    const listo = marcarListo(e, lavado.id);
    const mensaje = chatDe(listo, 2, lavado.clienteId).at(-1);
    expect(mensaje).not.toHaveProperty("foto");
    expect(mensaje?.texto).toContain("AB123CD");
    expect(mensaje?.texto).toContain("por el Local 2 de Lavadero.");
    expect(mensaje?.texto).toContain("$30.000");
    expect(ultimoLavado(listo, lavado.clienteId)).toMatchObject({ local: 2, id: lavado.id });
  });

  it("tocar dos veces no manda dos mensajes", () => {
    const { e, lavado } = cargar(nuevo());
    const una = marcarListo(e, lavado.id);
    expect(marcarListo(una, lavado.id)).toBe(una);
  });
});
