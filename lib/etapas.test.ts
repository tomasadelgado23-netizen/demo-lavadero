// Reunión del 16/12: secado (S1), WhatsApp opcional al tocar «Listo» (S2) y
// cupos por etapa (S4). Por defecto cada local lava 3 a la vez en las pruebas
// (`lugares`), y sin dato el secado entra 4 y el detailing 1.
import { describe, expect, it } from "vitest";
import { chatDe, paraRetirar } from "./consultas";
import { SIN_LUGAR_SECADO, avisoSecadoLleno, cuposDe, editarCupos, pasarASecado, secadoEn, textoCupo } from "./etapas";
import { esperandoEn, estadoDe, lavandoEn, lugaresLibres, lugaresOcupados } from "./lugares";
import { vacio } from "./pruebas/locales";
import { carga, cargaVarios, de, estados } from "./pruebas/lugares";
import { textoDeLaHora } from "./tablero";
import type { Estado, LocalId } from "./tipos";
import { secarYListo } from "./pruebas/listo";

const conCupoSecado = (e: Estado, local: LocalId, secado: string) => {
  const r = editarCupos(e, local, { secado, detailing: "1" });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
};

describe("secado (S1)", () => {
  it("un auto pasa de Lavando a Secado: cada columna muestra solo los de su etapa", () => {
    const { e, ids } = cargaVarios(vacio(), 2, 2);
    const r = pasarASecado(e, ids[0]);
    expect(estadoDe(de(r, ids[0]))).toBe("secado");
    expect(de(r, ids[0]).secado).toBe(r.ahora);
    expect(de(r, ids[0]).listo).toBeNull();
    expect(secadoEn(r, 2).map((l) => l.id)).toEqual([ids[0]]);
    expect(lavandoEn(r, 2).map((l) => l.id)).toEqual([ids[1]]);
    expect(paraRetirar(r, 2)).toEqual([]);
  });

  it("pasar a secado libera el lugar de lavado y entra el que espera", () => {
    const lleno = cargaVarios(vacio(), 2, 3);
    const a = carga(lleno.e, 2);
    const b = carga(a.e, 2);
    const r = pasarASecado(b.e, lleno.ids[0]);
    expect(estados(r, [lleno.ids[0], a.l.id, b.l.id])).toEqual(["secado", "lavando", "esperando"]);
    expect(de(r, a.l.id).empezo).toBe(r.ahora);
    expect(lugaresOcupados(r, 2)).toBe(3);
    expect(esperandoEn(r, 2).map((l) => l.id)).toEqual([b.l.id]);
  });

  it("con el secado lleno no pasa: sigue ocupando su lugar en Lavando y se avisa que no hay lugar", () => {
    const { e, ids } = cargaVarios(conCupoSecado(vacio(), 2, "1"), 2, 2);
    const uno = pasarASecado(e, ids[0]);
    expect(avisoSecadoLleno(e, 2)).toBeNull();
    expect(avisoSecadoLleno(uno, 2)).toBe("Secado lleno (1 de 1): sigue en Lavando.");
    expect(SIN_LUGAR_SECADO).toBe("Secado lleno");
    expect(pasarASecado(uno, ids[1])).toBe(uno);
    expect(estadoDe(de(uno, ids[1]))).toBe("lavando");
    expect(lugaresOcupados(uno, 2)).toBe(1);
  });

  it("de Secado a Listo: sale del secado, libera ese lugar y queda para retirar", () => {
    const { e, ids } = cargaVarios(conCupoSecado(vacio(), 2, "1"), 2, 2);
    const r = secarYListo(pasarASecado(e, ids[0]), ids[0]);
    expect(estadoDe(de(r, ids[0]))).toBe("listo");
    expect(secadoEn(r, 2)).toEqual([]);
    expect(paraRetirar(r, 2).map((l) => l.id)).toEqual([ids[0]]);
    expect(estadoDe(de(pasarASecado(r, ids[1]), ids[1]))).toBe("secado");
  });

  it("al que espera o ya está listo no se lo pasa a secado", () => {
    const lleno = cargaVarios(vacio(), 2, 3);
    const a = carga(lleno.e, 2);
    expect(pasarASecado(a.e, a.l.id)).toBe(a.e);
    const listo = secarYListo(a.e, lleno.ids[0]);
    expect(pasarASecado(listo, lleno.ids[0])).toBe(listo);
  });

  it("los de detailing no ocupan lugar de lavado ni aparecen en Esperando, Lavando o Secado", () => {
    const { e, l } = carga(vacio(), 2);
    const conDetailing: Estado = { ...e, lavados: e.lavados.map((x) => (x.id === l.id ? { ...x, detailing: true } : x)) };
    expect(lavandoEn(conDetailing, 2)).toEqual([]);
    expect(esperandoEn(conDetailing, 2)).toEqual([]);
    expect(secadoEn(conDetailing, 2)).toEqual([]);
    expect(lugaresLibres(conDetailing, 2)).toBe(3);
  });
});

describe("«Listo» con o sin WhatsApp (S2)", () => {
  it("«Listo y avisar»: queda avisado y sale el aviso por el WhatsApp del local", () => {
    const { e, l } = carga(vacio(), 1);
    const r = secarYListo(e, l.id, true);
    expect(de(r, l.id).avisado).toBe(true);
    expect(chatDe(r, 1, l.clienteId).at(-1)?.de).toBe("bot");
    expect(textoDeLaHora(r, de(r, l.id))).toMatch(/, avisado\.$/);
  });

  it("sin elegir, avisa como antes", () => {
    const { e, l } = carga(vacio(), 1);
    expect(de(secarYListo(e, l.id), l.id).avisado).toBe(true);
  });

  it("«Listo sin avisar»: queda listo, no sale ningún mensaje y libera el lugar igual", () => {
    const lleno = cargaVarios(vacio(), 1, 3);
    const a = carga(lleno.e, 1);
    const cliente = de(a.e, lleno.ids[0]).clienteId;
    const antes = chatDe(a.e, 1, cliente);
    const r = secarYListo(a.e, lleno.ids[0], false);
    expect(de(r, lleno.ids[0]).avisado).toBe(false);
    expect(de(r, lleno.ids[0]).listo).not.toBeNull();
    expect(chatDe(r, 1, cliente)).toEqual(antes);
    expect(estadoDe(de(r, a.l.id))).toBe("lavando");
    expect(textoDeLaHora({ ...r, ahora: Date.UTC(2026, 11, 8, 18) }, { ...de(r, lleno.ids[0]), listo: Date.UTC(2026, 11, 8, 17, 32) })).toBe("Listo 17:32, sin avisar.");
  });
});

describe("cupos por etapa (S4)", () => {
  it("sin dato: lavando usa los lugares del local, secado 4 y detailing 1", () => {
    expect(cuposDe(vacio(), 1)).toEqual({ lavando: 3, secado: 4, detailing: 1 });
  });

  it("se editan por local: el otro queda como estaba", () => {
    const r = editarCupos(vacio(), 2, { secado: " 2 ", detailing: "3" });
    if (!r.ok) throw new Error("no guardó");
    expect(cuposDe(r.estado, 2)).toEqual({ lavando: 3, secado: 2, detailing: 3 });
    expect(cuposDe(r.estado, 1)).toEqual({ lavando: 3, secado: 4, detailing: 1 });
  });

  it.each([
    [{ secado: "0", detailing: "1" }, { secado: "Poné cuántos autos entran en secado, de 1 a 20." }],
    [{ secado: "21", detailing: "1" }, { secado: "Poné cuántos autos entran en secado, de 1 a 20." }],
    [{ secado: "4", detailing: "dos" }, { detailing: "Poné cuántos autos entran en detailing, de 1 a 20." }],
  ])("con %j no guarda, dice qué corregir y no toca nada", (datos, errores) => {
    const e = vacio();
    const antes = structuredClone(e);
    expect(editarCupos(e, 1, datos)).toEqual({ ok: false, errores });
    expect(e).toEqual(antes);
  });

  it("cada etapa muestra cuántos hay y su cupo: «2 de 4»", () => {
    expect(textoCupo(2, 4)).toBe("2 de 4");
  });
});
