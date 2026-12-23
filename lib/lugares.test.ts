import { describe, expect, it } from "vitest";
import { NO_HAY_LUGAR, esperandoEn, estadoDe, lavandoEn, lugaresLibres, lugaresOcupados, textoLugares } from "./lugares";
import { vacio } from "./pruebas/locales";
import { carga, cargaVarios, estados } from "./pruebas/lugares";
import { secarYListo } from "./pruebas/listo";

/**
 * El cupo es cuántos autos se lavan a la vez en cada local (S13): 3 de arranque.
 * Con el local lleno, el auto queda «Esperando» y entra solo cuando se libera un lugar.
 */
describe("cargar un auto (S13)", () => {
  it("con un lugar libre entra a Lavando", () => {
    const r = carga(vacio(), 2);
    expect(r.esperando).toBe(false);
    expect(estadoDe(r.l)).toBe("lavando");
    expect(lugaresOcupados(r.e, 2)).toBe(1);
    expect(lugaresLibres(r.e, 2)).toBe(2);
  });

  it("con los 3 lugares ocupados, el cuarto queda Esperando y no ocupa lugar", () => {
    const lleno = cargaVarios(vacio(), 2, 3);
    expect(lugaresLibres(lleno.e, 2)).toBe(0);
    const r = carga(lleno.e, 2);
    expect(r.esperando).toBe(true);
    expect(estadoDe(r.l)).toBe("esperando");
    expect(r.l.listo).toBeNull();
    expect(lugaresOcupados(r.e, 2)).toBe(3);
    expect(esperandoEn(r.e, 2).map((l) => l.id)).toEqual([r.l.id]);
    expect(lavandoEn(r.e, 2).map((l) => l.id)).toEqual(lleno.ids);
    expect(NO_HAY_LUGAR).toBe("No hay lugar: queda esperando. Entra cuando se libere uno.");
  });

  it("los lugares son de cada local: con el Local 2 lleno, en el Local 1 entra a Lavando", () => {
    const lleno = cargaVarios(vacio(), 2, 3);
    const r = carga(lleno.e, 1);
    expect(estadoDe(r.l)).toBe("lavando");
    expect(lugaresOcupados(r.e, 1)).toBe(1);
  });

  it("«2 de 3 lugares ocupados»", () => {
    expect(textoLugares(2, 3)).toBe("2 de 3 lugares ocupados");
    expect(textoLugares(1, 1)).toBe("1 de 1 lugar ocupado");
  });
});

describe("«Listo» libera el lugar (S13, S16)", () => {
  // Secar es obligatorio (reunión en Alvear): se termina con «A secado» y «Listo»; el lugar lo libera el secado.
  it("terminando uno que se está lavando, entra el que espera hace más en ese local", () => {
    const lleno = cargaVarios(vacio(), 2, 3);
    const a = carga(lleno.e, 2);
    const b = carga(a.e, 2);
    const r = secarYListo(b.e, lleno.ids[2]);
    expect(estados(r, [lleno.ids[2], a.l.id, b.l.id])).toEqual(["listo", "lavando", "esperando"]);
    expect(lugaresOcupados(r, 2)).toBe(3);
  });

  it("a uno que espera no se le toca Listo: no hace nada", () => {
    const lleno = cargaVarios(vacio(), 2, 3);
    const a = carga(lleno.e, 2);
    expect(secarYListo(a.e, a.l.id)).toBe(a.e);
  });
});
