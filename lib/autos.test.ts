import { describe, expect, it } from "vitest";
import { adelantarDias, avisarPromo, cargarAuto, marcarListo, ofrecerPremium, type DatosAuto } from "./acciones";
import { recibirDeCliente } from "./bot";
import { delLocal } from "./cambios";
import { avisadosHoy, chatDe, clientesDe, clientesDormidos } from "./consultas";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado } from "./tipos";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);
const DATOS: DatosAuto = { patente: "AB123CD", telefono: "3515551234", servicio: "tradicional", local: 1, nombre: "Rita Benítez" };

function cargar(e: Estado, datos: Partial<DatosAuto> = {}) {
  const r = cargarAuto(e, { ...DATOS, ...datos });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, lavado: r.estado.lavados.at(-1) as Lavado };
}

/** Carga, termina y devuelve el estado con el auto ya entregado. */
function lavar(e: Estado, datos: Partial<DatosAuto> = {}) {
  const { e: x, lavado } = cargar(e, datos);
  return { e: marcarListo(x, lavado.id), lavado };
}

describe("varios autos por cliente (S9)", () => {
  it("un auto nuevo con un teléfono conocido se suma a la ficha de esa persona", () => {
    const base = nuevo();
    const marta = base.clientes[3];
    const { e, lavado } = cargar(base, { patente: "ae 111 aa", telefono: marta.telefono });
    expect(e.clientes).toHaveLength(40);
    expect(e.clientes.find((c) => c.id === marta.id)?.autos).toEqual([...marta.autos, "AE111AA"]);
    expect(lavado).toMatchObject({ clienteId: marta.id, patente: "AE111AA" });
  });

  it("un auto conocido se reconoce por la patente y no se repite en la ficha", () => {
    const base = nuevo();
    const marta = base.clientes[3];
    const { e, lavado } = cargar(base, { patente: marta.autos[0], telefono: "351 777 0000" });
    expect(lavado.clienteId).toBe(marta.id);
    expect(e.clientes.find((c) => c.id === marta.id)?.autos).toEqual(marta.autos);
  });

  it("los dos autos de la misma persona pueden estar adentro a la vez, el mismo auto no", () => {
    const uno = cargar(nuevo());
    const dos = cargarAuto(uno.e, { ...DATOS, patente: "AE111AA" });
    expect(dos.ok).toBe(true);
    expect(cargarAuto(uno.e, DATOS).ok).toBe(false);
  });

  it("el aviso de listo nombra el auto que se lavó", () => {
    const uno = cargar(nuevo());
    const dos = cargar(uno.e, { patente: "AE111AA" });
    const texto = chatDe(marcarListo(dos.e, dos.lavado.id), 1, dos.lavado.clienteId).at(-1)?.texto ?? "";
    expect(texto).toContain("AE111AA");
    expect(texto).not.toContain("AB123CD");
  });

  it("en los datos de ejemplo hay clientes con dos autos y ninguna patente repetida", () => {
    const e = nuevo();
    const patentes = e.clientes.flatMap((c) => c.autos);
    expect(e.clientes.filter((c) => c.autos.length === 2).length).toBeGreaterThanOrEqual(3);
    expect(new Set(patentes).size).toBe(patentes.length);
  });

  it("la promo le llega una vez a la persona, aunque tenga dos autos", () => {
    const base = nuevo();
    const conDos = clientesDormidos(base).find((d) => d.cliente.autos.length === 2)?.cliente;
    expect(conDos).toBeDefined();
    const local = clientesDe(base, 1).some((c) => c.id === conDos?.id) ? 1 : 2;
    const antes = chatDe(base, local, conDos?.id ?? "").length;
    expect(chatDe(avisarPromo(base, local, "traeTuAuto"), local, conDos?.id ?? "")).toHaveLength(antes + 1);
  });
});

describe("recordatorio de premium al equipo (S10, S11)", () => {
  const premium = () => lavar(nuevo(), { servicio: "premium" });
  /** Los avisos de cera del cliente de la prueba, en el Local 1 donde lavó: la semilla trae otros. */
  const avisosPremium = (e: Estado, clienteId = "n0") =>
    delLocal(e, 1).avisos.filter((a) => a.tipo === "premium" && a.clienteId === clienteId);

  it("a los 60 días de un premium le avisa al equipo, una sola vez", () => {
    const { e, lavado } = premium();
    const a45 = adelantarDias(adelantarDias(adelantarDias(e, 15), 15), 15);
    expect(avisosPremium(a45)).toHaveLength(0);
    const a60 = adelantarDias(a45, 15);
    expect(avisosPremium(a60)).toHaveLength(1);
    expect(avisosPremium(a60)[0]).toMatchObject({ clienteId: lavado.clienteId, resuelto: false });
    expect(avisosPremium(a60)[0].texto).toContain("AB123CD");
    // El premium se hizo en el Local 1: el Local 2 no recibe el aviso.
    expect(delLocal(a60, 2).avisos.filter((a) => a.clienteId === lavado.clienteId)).toEqual([]);
    expect(avisosPremium(adelantarDias(a60, 15))).toHaveLength(1);
  });

  it("no avisa por un lavado tradicional, ni a quien pidió la baja", () => {
    const tradicional = lavar(nuevo()).e;
    expect(avisosPremium(adelantarDias(tradicional, 60))).toHaveLength(0);
    const { e, lavado } = premium();
    // La baja se pide en el otro WhatsApp: vale igual.
    const baja = recibirDeCliente(e, 2, lavado.clienteId, "BAJA");
    expect(avisosPremium(adelantarDias(baja, 60))).toHaveLength(0);
  });

  it("ofrecerlo le manda el WhatsApp al cliente y cierra el aviso", () => {
    const { e, lavado } = premium();
    const futuro = adelantarDias(e, 60);
    const aviso = avisosPremium(futuro)[0];
    const ofrecido = ofrecerPremium(futuro, 1, aviso.id);
    expect(chatDe(ofrecido, 1, lavado.clienteId).at(-1)?.texto).toContain("premium");
    expect(chatDe(ofrecido, 1, lavado.clienteId).at(-1)?.texto).toContain("Si no querés recibir promos, respondé BAJA.");
    expect(delLocal(ofrecido, 1).avisos.find((a) => a.id === aviso.id)?.resuelto).toBe(true);
    expect(ofrecerPremium(ofrecido, 1, aviso.id)).toBe(ofrecido);
  });

  it("en los datos de ejemplo, al pasar 15 días ya aparece alguno", () => {
    const e = adelantarDias(nuevo(), 15);
    const premium = (local: 1 | 2) => delLocal(e, local).avisos.filter((a) => a.tipo === "premium").map((a) => a.clienteId);
    expect(premium(1)).toEqual(["c4", "c6"]);
    expect(premium(2)).toEqual(["c5"]);
  });
});

describe("avisados hoy en el mostrador", () => {
  it("trae los autos de ese local terminados hoy, el último arriba, y deja afuera los que se están lavando", () => {
    const base = nuevo();
    const primero = lavar(base, { patente: "AE111AA" });
    const segundo = lavar({ ...primero.e, ahora: primero.e.ahora + 60_000 }, { patente: "AE222BB" });
    const otroLocal = lavar(segundo.e, { patente: "AE333CC", local: 2 });
    const { e } = cargar(otroLocal.e, { patente: "AE444DD" });

    const avisados = avisadosHoy(e, 1);
    expect(avisados.slice(0, 2).map((l) => l.patente)).toEqual(["AE222BB", "AE111AA"]);
    expect(avisados.every((l) => l.local === 1 && l.listo !== null)).toBe(true);
    expect(avisados.map((l) => l.patente)).not.toContain("AE444DD");
    expect(avisados.map((l) => l.patente)).not.toContain("AE333CC");
  });

  it("no trae lo terminado ayer", () => {
    const e = adelantarDias(lavar(nuevo(), { patente: "AE111AA" }).e, 1);
    expect(avisadosHoy(e, 1).map((l) => l.patente)).not.toContain("AE111AA");
  });
});
