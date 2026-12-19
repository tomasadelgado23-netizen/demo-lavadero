import { describe, expect, it } from "vitest";
import { mandarMensajeLibre } from "./acciones";
import { adelantarDias } from "./pruebas/adelantar";
import { chatDe } from "./consultas";
import { DIA } from "./formato";
import { paraRecontactar, pasadosDeRitmo, perdidos, puedeContactar, resultadoDelMes, ritmoDe, seguimientoDe } from "./seguimiento";
import type { Estado, LocalId } from "./tipos";
import { vacio, conCliente, cargarYTerminar } from "./pruebas/locales";

describe("seguimiento de cada local (S32)", () => {
  it("el ritmo sale de los lavados de ese local", () => {
    const e = conCliente(vacio(), "juan", { 1: [10, 25, 40], 2: [5, 45] });
    expect(ritmoDe(e, 1, "juan")).toBe(15);
    expect(ritmoDe(e, 2, "juan")).toBe(40);
    // Los días, desde la última visita a cualquiera de los dos (S36).
    expect(seguimientoDe(e, 1, "juan")?.dias).toBe(5);
    expect(seguimientoDe(e, 2, "juan")?.dias).toBe(5);
    expect(seguimientoDe(e, 2, "nadie")).toBeNull();
  });

  it("si el Local 1 le mandó algo de venta hace 3 días, el recordatorio del Local 2 espera: la persona es una", () => {
    const base = conCliente(vacio(), "juan", { 1: [60], 2: [10, 25, 40] });
    const r = mandarMensajeLibre({ ...base, ahora: base.ahora + 12 * DIA }, 1, "{saludo} Abrimos el domingo.");
    if (!r.ok) throw new Error("no mandó");
    const e = adelantarDias(r.estado, 3);
    expect(puedeContactar(e, 2, "juan")).toBe(false);
    const recordatorios = (x: Estado) => chatDe(x, 2, "juan").filter((m) => m.texto.includes("no pasás"));
    expect(recordatorios(e)).toHaveLength(0);
    const despues = adelantarDias(e, 5);
    expect(recordatorios(despues)).toHaveLength(1);
    // El resultado del mes es de cada local.
    expect(resultadoDelMes(despues, 2).recontactados).toBe(1);
    expect(resultadoDelMes(despues, 1).recontactados).toBe(0);
  });
});

describe("si lavó en cualquier local, está al día (S36)", () => {
  const recordatorios = (x: Estado, local: LocalId) => chatDe(x, local, "juan").filter((m) => m.texto.includes("no pasás"));

  it("viene cada 15 al Local 2 y lavó ayer en el Local 1: el Local 2 no le manda el recordatorio ni lo lista", () => {
    // Al pasar 10 días: 20 desde el Local 2 (pasado de su ritmo de 15), pero 11 desde que lavó en el Local 1.
    const e = adelantarDias(conCliente(vacio(), "juan", { 1: [1], 2: [10, 25, 40] }), 10);
    expect(ritmoDe(e, 2, "juan")).toBe(15);
    expect(seguimientoDe(e, 2, "juan")).toMatchObject({ etapa: "alDia", dias: 11, ritmo: 15 });
    expect(recordatorios(e, 2)).toHaveLength(0);
    expect(recordatorios(e, 1)).toHaveLength(0);
    expect(pasadosDeRitmo(e, 2).map((s) => s.cliente.id)).not.toContain("juan");
    expect(e.locales[2].avisos.filter((a) => a.clienteId === "juan")).toEqual([]);
  });

  it("ni recontacto ni perdido en un local si vino hace poco al otro", () => {
    const recontactar = adelantarDias(conCliente(vacio(), "juan", { 1: [2], 2: [35, 50, 65] }), 1);
    expect(seguimientoDe(recontactar, 2, "juan")?.etapa).toBe("alDia");
    expect(paraRecontactar(recontactar, 2)).toBe(0);
    expect(pasadosDeRitmo(recontactar, 2)).toEqual([]);
    const perdido = conCliente(vacio(), "juan", { 1: [3], 2: [100] });
    expect(perdidos(perdido, 2)).toEqual([]);
  });

  it("sin una visita reciente en ningún local, el recordatorio sale igual", () => {
    // En el Local 1 viene cada 60: a los 20 días está al día ahí; en el Local 2 se pasó de su ritmo de 15.
    const e = adelantarDias(conCliente(vacio(), "juan", { 1: [60, 120], 2: [10, 25, 40] }), 10);
    expect(seguimientoDe(e, 2, "juan")).toMatchObject({ etapa: "atrasado", dias: 20 });
    expect(recordatorios(e, 2)).toHaveLength(1);
    expect(recordatorios(e, 1)).toHaveLength(0);
    expect(pasadosDeRitmo(e, 2).map((s) => s.cliente.id)).toEqual(["juan"]);
  });

  it("el aviso para recontactar del Local 2 desaparece si vuelve a lavar en el Local 1", () => {
    const e = adelantarDias(conCliente(vacio(), "juan", { 2: [35, 50, 65] }), 1);
    expect(paraRecontactar(e, 2)).toBe(1);
    const { e: volvio } = cargarYTerminar(e, 1, { patente: "AB123CD", telefono: "3515550001" });
    expect(paraRecontactar(volvio, 2)).toBe(0);
    expect(paraRecontactar(adelantarDias(volvio, 1), 2)).toBe(0);
  });
});
