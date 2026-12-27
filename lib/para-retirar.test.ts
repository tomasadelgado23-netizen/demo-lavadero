// «Para retirar» en el mostrador (S4 de la revisión del 14/12): los autos listos
// que el cliente todavía no pagó. Se paga al retirar, así que cobrar es la salida.
import { describe, expect, it } from "vitest";
import { cobrar, deshacerCobro } from "./acciones";
import { adelantarDias } from "./pruebas/adelantar";
import { paraRetirar } from "./consultas";
import { textoDeLaHora } from "./tablero";
import { MINUTO } from "./formato";
import { cargar, nuevo } from "./pruebas/acciones";
import type { Estado, LocalId } from "./tipos";
import { secarYListo } from "./pruebas/listo";

/** Carga y termina un auto, un minuto después del anterior. */
function lavar(e: Estado, patente: string, local: LocalId = 1) {
  const { e: x, lavado } = cargar({ ...e, ahora: e.ahora + MINUTO }, { patente, telefono: "351 555 1234", servicio: "tradicional", local, nombre: "Rita Benítez" });
  return { e: secarYListo(x, lavado.id), id: lavado.id };
}

const patentes = (e: Estado, local: LocalId = 1) => paraRetirar(e, local).map((l) => l.patente);

describe("para retirar", () => {
  it("trae los listos de ese local sin cobrar, el que espera hace más primero; no los que se lavan", () => {
    const base = nuevo();
    const antes = patentes(base);
    const uno = lavar(base, "AE111AA");
    const dos = lavar(uno.e, "AE222BB");
    const otroLocal = lavar(dos.e, "AE333CC", 2);
    const { e } = cargar(otroLocal.e, { patente: "AE444DD", telefono: "351 555 1234", servicio: "tradicional", local: 1, nombre: "Rita Benítez" });
    expect(patentes(e)).toEqual([...antes, "AE111AA", "AE222BB"]);
    expect(paraRetirar(e, 1).every((l) => l.local === 1 && l.listo !== null && l.cobro === null)).toBe(true);
    expect(patentes(e, 2)).toContain("AE333CC");
  });

  it("el que pagó sale de la lista; si se deshace el cobro, vuelve", () => {
    const { e, id } = lavar(nuevo(), "AE111AA");
    const cobrado = cobrar(e, id, "efectivo");
    expect(patentes(cobrado)).not.toContain("AE111AA");
    expect(patentes(deshacerCobro(cobrado, id))).toContain("AE111AA");
  });

  it("los de los datos de ejemplo ya cobrados no aparecen", () => {
    const e = nuevo();
    const ids = new Set(paraRetirar(e, 1).map((l) => l.id));
    expect(e.lavados.filter((l) => l.local === 1 && l.cobro).some((l) => ids.has(l.id))).toBe(false);
  });

  it("lo terminado ayer sin cobrar sigue (QA final, S1)", () => {
    const e = adelantarDias(lavar(nuevo(), "AE111AA").e, 1);
    expect(patentes(e)).toContain("AE111AA");
  });

  it("cada renglón dice a qué hora quedó listo y que el cliente ya está avisado", () => {
    const { e, id } = lavar(nuevo(), "AE111AA");
    const lavado = e.lavados.find((l) => l.id === id);
    if (!lavado) throw new Error("no está");
    expect(textoDeLaHora({ ...e, ahora: Date.UTC(2026, 11, 8, 18) }, { ...lavado, listo: Date.UTC(2026, 11, 8, 17, 32) })).toBe("Listo 17:32, avisado.");
  });
});
