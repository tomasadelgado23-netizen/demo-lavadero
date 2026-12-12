import { describe, expect, it } from "vitest";
import { avisarPromo, cargarAuto, crearPromo, marcarListo, terminarPromo } from "./acciones";
import { mandarAPerdidos } from "./seguimiento";
import { descuentoPara } from "./consultas";
import { DIA } from "./formato";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado } from "./tipos";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);
const TEL = "3515551234";

function cargar(e: Estado, patente: string, telefono = TEL) {
  const r = cargarAuto(e, { patente, telefono, servicio: "tradicional", local: 1 });
  if (!r.ok) throw new Error(`no cargó ${patente}`);
  return { e: r.estado, lavado: r.estado.lavados.at(-1) as Lavado };
}
function con(e: Estado, ...promos: Parameters<typeof crearPromo>[1][]) {
  return promos.reduce((x, p) => {
    const r = crearPromo(x, p);
    if (!r.ok) throw new Error("no creó la promo");
    return r.estado;
  }, e);
}

describe("promo: segundo auto (S26)", () => {
  it("el segundo auto del mismo cliente, el mismo día, sale con el descuento; el primero no", () => {
    const e = con(nuevo(), { tipo: "segundoAuto", descuento: 30 });
    const uno = cargar(e, "AB123CD");
    expect(uno.lavado.importe).toBe(30000);
    const dos = cargar(uno.e, "AC456EF");
    expect(dos.lavado.importe).toBe(21000);
    expect(descuentoPara(uno.e, uno.lavado.clienteId, "AC456EF")).toEqual({ porcentaje: 30, motivo: "segundo auto del día" });
  });

  it("el mismo auto dos veces no cuenta como segundo", () => {
    const e = con(nuevo(), { tipo: "segundoAuto", descuento: 30 });
    const uno = cargar(e, "AB123CD");
    expect(descuentoPara(uno.e, uno.lavado.clienteId, "AB123CD")).toBeNull();
  });
});

describe("promo: cada N lavados (S26)", () => {
  it("el lavado número N sale con el descuento", () => {
    let e = con(nuevo(), { tipo: "cadaN", cada: 3, descuento: 50 });
    const importes: number[] = [];
    for (let i = 0; i < 4; i++) {
      const r = cargar(e, "AB123CD");
      importes.push(r.lavado.importe);
      const listo = marcarListo(r.e, r.lavado.id);
      e = { ...listo, ahora: listo.ahora + DIA };
    }
    expect(importes).toEqual([30000, 30000, 15000, 30000]);
  });
});

describe("promo: un día (S26)", () => {
  it("todo lo cargado ese día sale con el descuento; al otro día, no", () => {
    const e = con(nuevo(), { tipo: "unDia", dia: HOY, descuento: 20 });
    expect(cargar(e, "AB123CD").lavado.importe).toBe(24000);
    expect(cargar({ ...e, ahora: e.ahora + DIA }, "AB123CD").lavado.importe).toBe(30000);
    expect(descuentoPara(e, null, "ZZ999ZZ")).toEqual({ porcentaje: 20, motivo: "promo del día" });
  });

  it("no se puede armar para un día que ya pasó", () => {
    expect(crearPromo(nuevo(), { tipo: "unDia", dia: HOY - DIA, descuento: 20 })).toEqual({
      ok: false,
      errores: { promo: "Elegí hoy o un día que venga." },
    });
  });
});

describe("promos juntas (S26)", () => {
  it("no se suman: va la mejor", () => {
    const e = con(nuevo(), { tipo: "unDia", dia: HOY, descuento: 20 }, { tipo: "segundoAuto", descuento: 30 });
    const uno = cargar(e, "AB123CD");
    expect(uno.lavado.importe).toBe(24000);
    expect(cargar(uno.e, "AC456EF").lavado.importe).toBe(21000);
  });

  it("una por tipo: armar otra reemplaza la anterior; terminarla la saca", () => {
    const e = con(nuevo(), { tipo: "segundoAuto", descuento: 30 }, { tipo: "segundoAuto", descuento: 20 });
    expect(e.promos).toEqual([expect.objectContaining({ tipo: "segundoAuto", descuento: 20 })]);
    const sin = terminarPromo(e, e.promos[0].id);
    expect(sin.promos).toEqual([]);
  });

  it("el descuento personal se gasta solo si fue el que se usó", () => {
    const base = mandarAPerdidos(crearSemilla(HOY));
    const dormido = base.clientes.find((c) => c.descuento === 15)!;
    const e = con(base, { tipo: "unDia", dia: HOY, descuento: 20 });
    const r = cargarAuto(e, { patente: dormido.autos[0], telefono: dormido.telefono, servicio: "tradicional", local: 1 });
    if (!r.ok) throw new Error("no cargó");
    expect(r.estado.lavados.at(-1)?.importe).toBe(24000);
    expect(r.estado.clientes.find((c) => c.id === dormido.id)?.descuento).toBe(15);
  });

  it("descuento entre 5 y 90, y cada entre 2 y 20", () => {
    const error = { ok: false, errores: { promo: "Revisá los números de la promo." } };
    expect(crearPromo(nuevo(), { tipo: "segundoAuto", descuento: 0 })).toEqual(error);
    expect(crearPromo(nuevo(), { tipo: "cadaN", cada: 1, descuento: 50 })).toEqual(error);
  });
});

describe("avisar a los clientes (S26)", () => {
  it("le llega a todos menos a los que pidieron la baja, con la opción de baja", () => {
    const base = nuevo();
    const baja = base.clientes[0];
    const e = con({ ...base, clientes: base.clientes.map((c) => (c.id === baja.id ? { ...c, sinPromos: true } : c)) }, { tipo: "segundoAuto", descuento: 30 });
    const avisado = avisarPromo(e, e.promos[0].id);
    const recibieron = avisado.clientes.filter((c) => avisado.chats[c.id]?.at(-1)?.texto.includes("segundo auto"));
    expect(recibieron).toHaveLength(base.clientes.length - 1);
    expect(avisado.chats[baja.id]?.at(-1)?.texto ?? "").not.toContain("segundo auto");
    expect(avisado.chats[recibieron[0].id].at(-1)?.texto).toContain("BAJA");
  });

  it("«traé tu auto» es solo un mensaje, sin descuento", () => {
    const e = nuevo();
    const avisado = avisarPromo(e, "traeTuAuto");
    const c = avisado.clientes[1];
    expect(avisado.chats[c.id].at(-1)?.texto).toMatch(/te esperamos/i);
    expect(avisado.promos).toEqual([]);
    expect(descuentoPara(avisado, c.id, c.autos[0])).toBeNull();
  });

  it("cada N lavados: el mensaje dice cuántos le faltan", () => {
    const e = con(nuevo(), { tipo: "cadaN", cada: 5, descuento: 50 });
    const nuevoCliente = cargar(e, "AB123CD");
    const avisado = avisarPromo(nuevoCliente.e, nuevoCliente.e.promos[0].id);
    expect(avisado.chats[nuevoCliente.lavado.clienteId].at(-1)?.texto).toContain("Te faltan 4");
  });
});
