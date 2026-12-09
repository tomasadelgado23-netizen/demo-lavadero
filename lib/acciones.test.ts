import { describe, expect, it } from "vitest";
import { adelantarDias, cargarAuto, cerrarDia, mandarPromo, marcarListo } from "./acciones";
import { clientesDormidos, destinatariosPromo, resumenDelDia, ultimoLavado } from "./consultas";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado } from "./tipos";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);
const DATOS = { patente: "ab 123 cd", telefono: "0351 15 555 1234", servicio: "completo", local: 2 } as const;

function cargar(e: Estado, datos: Parameters<typeof cargarAuto>[1] = DATOS) {
  const r = cargarAuto(e, datos);
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  const lavado = r.estado.lavados.at(-1) as Lavado;
  return { e: r.estado, lavado };
}

describe("semilla (spec §3)", () => {
  it("tiene 40 clientes, 12 dormidos y 25 autos hoy entre los dos locales", () => {
    const e = nuevo();
    expect(e.clientes).toHaveLength(40);
    expect(new Set(e.clientes.map((c) => c.patente)).size).toBe(40);
    expect(clientesDormidos(e)).toHaveLength(12);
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
    expect(cliente).toMatchObject({ patente: "AB123CD", telefono: "3515551234" });
    expect(lavado).toMatchObject({ local: 2, servicio: "completo", importe: 20000, listo: null });
    expect(e.clientes).toHaveLength(41);
    expect(e.clienteActivo).toBe(lavado.clienteId);
  });

  it("no duplica a un cliente que vuelve y actualiza su teléfono", () => {
    const base = nuevo();
    const dormido = clientesDormidos(base)[0].cliente;
    const { e } = cargar(base, { ...DATOS, patente: dormido.patente });
    expect(e.clientes).toHaveLength(40);
    expect(e.clientes.find((c) => c.id === dormido.id)?.telefono).toBe("3515551234");
  });

  it("dice qué falta en cada campo y no carga nada", () => {
    const r = cargarAuto(nuevo(), { patente: " ", telefono: "123", servicio: null, local: 1 });
    expect(r).toMatchObject({ ok: false });
    if (!r.ok) expect(Object.keys(r.errores).sort()).toEqual(["patente", "servicio", "telefono"]);
  });

  it("no deja cargar dos veces un auto que está adentro", () => {
    const { e } = cargar(nuevo());
    const r = cargarAuto(e, DATOS);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores.patente).toContain("Local 2");
  });
});

describe("marcarListo", () => {
  it("manda el WhatsApp con local, foto e importe, y actualiza el último lavado", () => {
    const { e, lavado } = cargar(nuevo());
    const listo = marcarListo(e, lavado.id, "ejemplo");
    const mensaje = listo.chats[lavado.clienteId].at(-1);
    expect(mensaje?.foto).toBe("ejemplo");
    expect(mensaje?.texto).toContain("AB123CD");
    expect(mensaje?.texto).toContain("Lavadero Sierras, Local 2");
    expect(mensaje?.texto).toContain("$20.000");
    expect(ultimoLavado(listo, lavado.clienteId)).toMatchObject({ local: 2, id: lavado.id });
  });

  it("tocar dos veces no manda dos mensajes", () => {
    const { e, lavado } = cargar(nuevo());
    const una = marcarListo(e, lavado.id, "ejemplo");
    expect(marcarListo(una, lavado.id, "ejemplo")).toBe(una);
  });
});

describe("reporte (criterio 6)", () => {
  it("suma lo que se cargó en la reunión, recién cuando está listo", () => {
    const { e, lavado } = cargar(nuevo());
    const antes = resumenDelDia(e).locales[1];
    const despues = resumenDelDia(marcarListo(e, lavado.id, "ejemplo")).locales[1];
    expect(despues.total - antes.total).toBe(20000);
    expect(despues.autos - antes.autos).toBe(1);
  });

  it("cuadra con los lavados y compara contra el mismo día de la semana anterior", () => {
    const e = cerrarDia(nuevo());
    const r = resumenDelDia(e);
    const suma = (desde: number) =>
      e.lavados
        .filter((l) => l.listo !== null && l.listo >= desde && l.listo < desde + 86_400_000)
        .reduce((t, l) => t + l.importe, 0);
    expect(r.total).toBe(suma(HOY));
    expect(r.totalAntes).toBe(suma(HOY - 7 * 86_400_000));
    expect(r.totalAntes).toBeGreaterThan(0);
    expect(r.autos).toBe(25);
  });

  it("a las 21 le llega al dueño una sola vez y no quedan autos adentro", () => {
    const e = cerrarDia(nuevo());
    expect(e.ahora).toBe(HOY + 21 * 3_600_000);
    expect(e.chatDueno).toHaveLength(1);
    expect(e.chatDueno[0].texto).toContain("Local 1");
    expect(e.chatDueno[0].texto).toContain("Local 2");
    expect(e.lavados.every((l) => l.listo !== null)).toBe(true);
    expect(cerrarDia(e)).toBe(e);
  });
});

describe("recompra (criterio 4)", () => {
  it("a los 15 días le escribe al que no volvió, y no a los que siguen viniendo", () => {
    const { e, lavado } = cargar(nuevo());
    const futuro = adelantarDias(marcarListo(e, lavado.id, "ejemplo"), 15);
    expect(futuro.chats[lavado.clienteId].at(-1)?.texto).toContain("15%");
    const habitual = futuro.clientes.find((c) => c.habitual);
    const textos = (futuro.chats[habitual?.id ?? ""] ?? []).map((m) => m.texto);
    expect(textos.some((t) => t.includes("15%"))).toBe(false);
  });

  it("el día nuevo también tiene autos y semana anterior para comparar", () => {
    const r = resumenDelDia(adelantarDias(nuevo(), 15));
    expect(r.total).toBeGreaterThan(0);
    expect(r.totalAntes).toBeGreaterThan(0);
  });

  it("no repite el recordatorio si se vuelve a adelantar", () => {
    const { e, lavado } = cargar(nuevo());
    const uno = adelantarDias(marcarListo(e, lavado.id, "ejemplo"), 15);
    const dos = adelantarDias(uno, 15);
    expect(dos.chats[lavado.clienteId]).toHaveLength(uno.chats[lavado.clienteId].length);
  });

  it("el descuento prometido se aplica una vez, en el próximo lavado", () => {
    const { e, lavado } = cargar(nuevo());
    const futuro = adelantarDias(marcarListo(e, lavado.id, "ejemplo"), 15);
    const vuelve = cargar(futuro);
    expect(vuelve.lavado.importe).toBe(17000);
    const otra = cargar(marcarListo(vuelve.e, vuelve.lavado.id, "ejemplo"));
    expect(otra.lavado.importe).toBe(20000);
  });
});

describe("promo a los que no vienen (criterio 5)", () => {
  it("le llega a los 12 y no se puede mandar dos veces", () => {
    const base = nuevo();
    const ids = clientesDormidos(base).map((d) => d.cliente.id);
    const e = mandarPromo(base, 20);
    for (const id of ids) expect(e.chats[id].at(-1)?.texto).toContain("20%");
    expect(Object.keys(e.chats)).toHaveLength(12);
    expect(destinatariosPromo(e)).toHaveLength(0);
    expect(mandarPromo(e, 20)).toBe(e);
  });

  it("saltea a quien pidió la baja", () => {
    const base = nuevo();
    const id = clientesDormidos(base)[0].cliente.id;
    const conBaja = { ...base, clientes: base.clientes.map((c) => (c.id === id ? { ...c, sinPromos: true } : c)) };
    expect(mandarPromo(conBaja, 15).chats[id]).toBeUndefined();
  });
});
