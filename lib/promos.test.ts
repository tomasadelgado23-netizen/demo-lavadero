import { describe, expect, it } from "vitest";
import { avisarPromo, cargarAuto, crearPromo, terminarPromo } from "./acciones";
import { mandarAPerdidos } from "./seguimiento";
import { delLocal } from "./cambios";
import { chatDe, clientesDe, descuentoPara, nombreDeLaCarga } from "./consultas";
import { DIA } from "./formato";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado } from "./tipos";
import { secarYListo } from "./pruebas/listo";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);
const TEL = "3515551234";

function cargar(e: Estado, patente: string, telefono = TEL) {
  // Como en el formulario: el nombre guardado se precarga; si es nuevo, se escribe.
  const r = cargarAuto(e, { patente, telefono, servicio: "tradicional", local: 1, nombre: nombreDeLaCarga(e, patente, telefono) || "Rita Benítez" });
  if (!r.ok) throw new Error(`no cargó ${patente}`);
  return { e: r.estado, lavado: r.estado.lavados.at(-1) as Lavado };
}
/** Las promos del Local 1, donde se carga en estas pruebas. */
function con(e: Estado, ...promos: Parameters<typeof crearPromo>[2][]) {
  return promos.reduce((x, p) => {
    const r = crearPromo(x, 1, p);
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
    expect(descuentoPara(uno.e, 1, uno.lavado.clienteId, "AC456EF")).toEqual({ porcentaje: 30, motivo: "segundo auto del día" });
  });

  it("el mismo auto dos veces no cuenta como segundo", () => {
    const e = con(nuevo(), { tipo: "segundoAuto", descuento: 30 });
    const uno = cargar(e, "AB123CD");
    expect(descuentoPara(uno.e, 1, uno.lavado.clienteId, "AB123CD")).toBeNull();
  });
});

describe("promo: cada N lavados (S26)", () => {
  it("el lavado número N sale con el descuento", () => {
    let e = con(nuevo(), { tipo: "cadaN", cada: 3, descuento: 50 });
    const importes: number[] = [];
    for (let i = 0; i < 4; i++) {
      const r = cargar(e, "AB123CD");
      importes.push(r.lavado.importe);
      const listo = secarYListo(r.e, r.lavado.id);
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
    expect(descuentoPara(e, 1, null, "ZZ999ZZ")).toEqual({ porcentaje: 20, motivo: "promo del día" });
    expect(descuentoPara(e, 2, null, "ZZ999ZZ")).toBeNull();
  });

  it("no se puede armar para un día que ya pasó", () => {
    expect(crearPromo(nuevo(), 1, { tipo: "unDia", dia: HOY - DIA, descuento: 20 })).toEqual({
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
    expect(delLocal(e, 1).promos).toEqual([expect.objectContaining({ tipo: "segundoAuto", descuento: 20 })]);
    expect(delLocal(e, 2).promos).toEqual([]);
    const sin = terminarPromo(e, 1, delLocal(e, 1).promos[0].id);
    expect(delLocal(sin, 1).promos).toEqual([]);
  });

  it("el descuento personal se gasta solo si fue el que se usó", () => {
    const base = mandarAPerdidos(crearSemilla(HOY), 1);
    const dormido = base.clientes.find((c) => c.descuento === 15)!;
    const e = con(base, { tipo: "unDia", dia: HOY, descuento: 20 });
    const r = cargarAuto(e, { patente: dormido.autos[0], telefono: dormido.telefono, servicio: "tradicional", local: 1 });
    if (!r.ok) throw new Error("no cargó");
    expect(r.estado.lavados.at(-1)?.importe).toBe(24000);
    expect(r.estado.clientes.find((c) => c.id === dormido.id)?.descuento).toBe(15);
  });

  it("descuento entre 5 y 90, y cada entre 2 y 20", () => {
    const error = { ok: false, errores: { promo: "Revisá los números de la promo." } };
    expect(crearPromo(nuevo(), 1, { tipo: "segundoAuto", descuento: 0 })).toEqual(error);
    expect(crearPromo(nuevo(), 1, { tipo: "cadaN", cada: 1, descuento: 50 })).toEqual(error);
  });
});

describe("avisar a los clientes (S26)", () => {
  it("le llega a todos los del local menos a los que pidieron la baja, con la opción de baja", () => {
    const base = nuevo();
    const baja = clientesDe(base, 1)[0];
    const e = con({ ...base, clientes: base.clientes.map((c) => (c.id === baja.id ? { ...c, sinPromos: true } : c)) }, { tipo: "segundoAuto", descuento: 30 });
    const avisado = avisarPromo(e, 1, delLocal(e, 1).promos[0].id);
    const recibieron = avisado.clientes.filter((c) => chatDe(avisado, 1, c.id).at(-1)?.texto.includes("segundo auto"));
    expect(recibieron).toHaveLength(clientesDe(base, 1).length - 1);
    expect(chatDe(avisado, 1, baja.id).at(-1)?.texto ?? "").not.toContain("segundo auto");
    expect(chatDe(avisado, 1, recibieron[0].id).at(-1)?.texto).toContain("BAJA");
  });

  it("«traé tu auto» es solo un mensaje, sin descuento, que invita al local", () => {
    const e = nuevo();
    const avisado = avisarPromo(e, 1, "traeTuAuto");
    const c = clientesDe(avisado, 1)[1];
    expect(chatDe(avisado, 1, c.id).at(-1)?.texto).toMatch(/te esperamos en Lavadero, Local 1,/i);
    expect(delLocal(avisado, 1).promos).toEqual([]);
    expect(descuentoPara(avisado, 1, c.id, c.autos[0])).toBeNull();
  });

  it("cada N lavados: el mensaje dice cuántos le faltan", () => {
    const e = con(nuevo(), { tipo: "cadaN", cada: 5, descuento: 50 });
    const nuevoCliente = cargar(e, "AB123CD");
    const avisado = avisarPromo(nuevoCliente.e, 1, delLocal(nuevoCliente.e, 1).promos[0].id);
    expect(chatDe(avisado, 1, nuevoCliente.lavado.clienteId).at(-1)?.texto).toContain("Te faltan 4");
  });
});
