import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FilaAviso } from "@/components/FilaAviso";
import { PanelAvisar } from "@/components/PanelAvisar";
import { avisar } from "./cambios";
import { avisosAbiertos } from "./consultas";
import { cargarAuto, marcarListo, pasarASecado, recibirPromos } from "./acciones";
import { conCliente, vacio } from "./pruebas/locales";
import { tocar, usar } from "./pruebas/tocar";
import { crearToques, toques } from "./toques";
import type { Estado } from "./tipos";

const abrir = vi.fn();
beforeEach(() => {
  abrir.mockReset().mockReturnValue({});
  vi.stubGlobal("window", { open: abrir });
  vi.stubGlobal("document", { getElementById: () => null, querySelector: () => null });
  vi.spyOn(toques, "accion").mockImplementation(crearToques().accion);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const conAviso = (tipo: "recordatorio" | "recontactar" | "premium" | "baja") => avisar(conCliente(vacio(), "c1", { 1: [40] }), 1, { clienteId: "c1", tipo, texto: "x" });

describe("Avisos de quien no quiere promos", () => {
  it.each(["recordatorio", "recontactar", "premium"] as const)("«%s» no se ofrece; si vuelve a recibir, reaparece", (tipo) => {
    const e = conAviso(tipo);
    expect(avisosAbiertos(e, 1)).toHaveLength(1);
    const sin = recibirPromos(e, "c1", false);
    expect(avisosAbiertos(sin, 1)).toEqual([]);
    expect(avisosAbiertos(recibirPromos(sin, "c1", true), 1)).toHaveLength(1);
  });
  it("su pedido de baja se sigue viendo hasta atenderlo", () => {
    const e = conAviso("baja");
    expect(avisosAbiertos({ ...e, clientes: e.clientes.map((c) => ({ ...c, sinPromos: true })) }, 1)).toHaveLength(1);
  });
});

describe("si la acción ya no corresponde, WhatsApp no se abre con un mensaje viejo", () => {
  it.each([["recordatorio", "Mandar recordatorio"], ["recontactar", "Mandar promo"]] as const)("Avisos, %s", (tipo, que) => {
    // Lo último que le salió: el aviso de un lavado anterior.
    const base = conAviso(tipo);
    const viejo = { id: "m1", de: "bot" as const, texto: "Tu auto ya está listo", hora: base.ahora - 1 };
    const listo: Estado = { ...base, locales: { ...base.locales, 1: { ...base.locales[1], chats: { c1: [viejo] } } } };
    const estado: Estado = { ...listo, clientes: listo.clientes.map((c) => ({ ...c, sinPromos: true })) };
    const hacer = vi.fn();
    tocar(usar(FilaAviso, { aviso: estado.locales[1].avisos.at(-1)!, estado, local: 1 as const, hacer }), que, 1000);
    expect(abrir).not.toHaveBeenCalled();
    // El pedido se hace igual: la app dice por qué no entra.
    expect(hacer).toHaveBeenCalledTimes(1);
    const bien = vi.fn();
    tocar(usar(FilaAviso, { aviso: listo.locales[1].avisos.at(-1)!, estado: listo, local: 1 as const, hacer: bien }), que, 5000);
    expect(abrir).toHaveBeenCalledTimes(1);
  });
  it("«Listo y avisar» de un auto que otro equipo ya marcó", () => {
    const r = cargarAuto(vacio(), { patente: "AB123CD", telefono: "3515551234", nombre: "Rita", servicio: "premium", local: 1 });
    if (!r.ok) throw new Error("no cargó");
    const seco = pasarASecado(r.estado, r.estado.lavados[0].id);
    const listo = marcarListo(seco, seco.lavados[0].id, true);
    const hacer = vi.fn();
    tocar(usar(PanelAvisar, { lavado: seco.lavados[0], estado: listo, hacer }), "Listo y avisar", 1000);
    expect(abrir).not.toHaveBeenCalled();
    expect(hacer).toHaveBeenCalledTimes(1);
  });
});
