import { describe, expect, it } from "vitest";
import * as acciones from "./acciones";
import { esperandoEn, estadoDe, lavandoEn, lugaresLibres, lugaresOcupados } from "./lugares";
import { HOY, vacio } from "./pruebas/locales";
import { carga, cargaVarios, de, estados } from "./pruebas/lugares";
import { crearSemilla } from "./semilla";
import type { Lavado } from "./tipos";
import { secarYListo } from "./pruebas/listo";

/**
 * Sin «Ya se termina» (S16): el lugar se libera recién con «Listo», y en ese
 * momento entra el que espera hace más en ese local. Mientras el auto sigue en
 * Lavando, ocupa su lugar.
 */
describe("solo «Listo» libera un lugar (S16)", () => {
  it("no hay acción para liberar el lugar dejando el auto en Lavando", () => {
    expect(Object.keys(acciones)).not.toContain("yaSeTermina");
    expect(Object.keys(acciones)).not.toContain("deshacerYaSeTermina");
  });

  it("todo lo que está en Lavando ocupa lugar, aunque traiga una marca vieja de «Ya se termina»", () => {
    const lleno = cargaVarios(vacio(), 2, 3);
    const viejo = { ...lleno.e, lavados: lleno.e.lavados.map((l) => (l.id === lleno.ids[0] ? ({ ...l, termina: lleno.e.ahora } as Lavado) : l)) };
    expect(estados(viejo, lleno.ids)).toEqual(["lavando", "lavando", "lavando"]);
    expect(lugaresOcupados(viejo, 2)).toBe(3);
    expect(lugaresLibres(viejo, 2)).toBe(0);
    expect(estadoDe(carga(viejo, 2).l)).toBe("esperando");
  });

  // Secar es obligatorio (reunión en Alvear): «A secado» y «Listo»; el lugar de lavado se libera al pasar a secado.
  it("terminar el más viejo («A secado» y «Listo») lo saca de Lavando y entra el que espera hace más, solo en ese local", () => {
    const lleno = cargaVarios(vacio(), 2, 3);
    const a = carga(lleno.e, 2);
    const b = carga(a.e, 2);
    const uno = cargaVarios(b.e, 1, 3);
    const c = carga(uno.e, 1);
    const r = secarYListo(c.e, lleno.ids[0]);
    expect(estados(r, [lleno.ids[0], a.l.id, b.l.id, c.l.id])).toEqual(["listo", "lavando", "esperando", "esperando"]);
    expect(de(r, a.l.id).empezo).toBe(r.ahora);
    expect(lavandoEn(r, 2).map((l) => l.id)).toEqual([lleno.ids[1], lleno.ids[2], a.l.id]);
    expect(esperandoEn(r, 2).map((l) => l.id)).toEqual([b.l.id]);
    expect(lugaresOcupados(r, 2)).toBe(3);
  });

  it("la demo arranca sin ningún auto «terminando»", () => {
    const e = crearSemilla(HOY);
    // Reunión 16/12 (S1): la semilla trae algunos autos en secado, que es una etapa, no «terminando».
    expect(e.lavados.every((l) => ["esperando", "lavando", "secado", "listo", "cobrado"].includes(estadoDe(l)))).toBe(true);
    expect(e.lavados.some((l) => "termina" in l)).toBe(false);
  });
});
