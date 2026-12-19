import { describe, expect, it } from "vitest";
import { avisarPromo, cerrarDia, crearPromo, mandarMensajeLibre } from "./acciones";
import { darDeBaja, recibirDeCliente } from "./bot";
import { chatDe, clientesDe, descuentoPara, resumenDelDia } from "./consultas";
import { pesos } from "./formato";
import type { Estado, LocalId } from "./tipos";
import { nuevo, vacio, conCliente } from "./pruebas/locales";

describe("promos de cada local (S32)", () => {
  function conPromoEn1(e: Estado) {
    const r = crearPromo(e, 1, { tipo: "segundoAuto", descuento: 30 });
    if (!r.ok) throw new Error("no creó");
    return r.estado;
  }

  it("la promo del Local 1 les llega solo a sus clientes sin baja, por el chat del Local 1", () => {
    let e = conCliente(vacio(), "ana", { 1: [5] }, { autos: ["AA111AA"], telefono: "3515550011" });
    e = conCliente(e, "beto", { 2: [5] }, { autos: ["BB222BB"], telefono: "3515550022" });
    e = conCliente(e, "caro", { 1: [5], 2: [9] }, { autos: ["CC333CC"], telefono: "3515550033" });
    e = conCliente(e, "dani", { 1: [5] }, { autos: ["DD444DD"], telefono: "3515550044", sinPromos: true });
    e = conPromoEn1(e);
    const avisado = avisarPromo(e, 1, e.locales[1].promos[0].id);
    const recibieron = (local: LocalId) => clientesDe(avisado, local).filter((c) => chatDe(avisado, local, c.id).some((m) => m.texto.includes("segundo auto"))).map((c) => c.id);
    expect(recibieron(1)).toEqual(["ana", "caro"]);
    expect(recibieron(2)).toEqual([]);
    expect(chatDe(avisado, 1, "beto")).toEqual([]);
    // La promo es del Local 1: en el Local 2 no descuenta.
    expect(descuentoPara(avisado, 1, "ana", "ZZ999ZZ")).toBeNull();
  });

  it("la baja pedida en el chat del Local 2, dada por el encargado (S14), frena las promos del Local 1", () => {
    const e = conPromoEn1(conCliente(vacio(), "caro", { 1: [5], 2: [9] }));
    const pidio = recibirDeCliente(e, 2, "caro", "BAJA");
    const baja = darDeBaja(pidio, 2, pidio.locales[2].avisos[0].id);
    const avisado = avisarPromo(baja, 1, baja.locales[1].promos[0].id);
    expect(chatDe(avisado, 1, "caro")).toEqual([]);
    const libre = mandarMensajeLibre(baja, 1, "{saludo} Abrimos el domingo.");
    expect(libre.ok && chatDe(libre.estado, 1, "caro")).toEqual([]);
  });

  it("el mensaje libre va solo a los clientes del local", () => {
    let e = conCliente(vacio(), "ana", { 1: [5] }, { autos: ["AA111AA"], telefono: "3515550011" });
    e = conCliente(e, "beto", { 2: [5] }, { autos: ["BB222BB"], telefono: "3515550022" });
    const r = mandarMensajeLibre(e, 2, "{saludo} Abrimos el domingo.");
    if (!r.ok) throw new Error("no mandó");
    expect(chatDe(r.estado, 2, "beto").at(-1)?.texto).toContain("Abrimos el domingo.");
    expect(chatDe(r.estado, 1, "ana")).toEqual([]);
    expect(chatDe(r.estado, 2, "ana")).toEqual([]);
  });
});

describe("el reporte de las 21 (S32)", () => {
  it("sigue siendo un solo mensaje al dueño con los dos locales y el total", () => {
    const e = cerrarDia(nuevo(), true);
    expect(e.chatDueno).toHaveLength(1);
    const lineas = e.chatDueno[0].texto.split("\n");
    const r = resumenDelDia(e);
    expect(lineas[0]).toMatch(/^Así cerró el /);
    expect(lineas[0]).toContain(`*${pesos(r.total)} · ${r.autos} autos*`);
    for (const l of r.locales) expect(lineas.some((x) => x.startsWith(`Local ${l.local}: ${pesos(l.total)} · ${l.autos} autos`))).toBe(true);
    expect(lineas).toContain("Hoy hay 4 clientes para recontactar.");
  });
});
