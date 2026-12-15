import { describe, expect, it } from "vitest";
import { deshacerYaSeTermina, marcarListo, yaSeTermina } from "./acciones";
import { NO_HAY_LUGAR, esperandoEn, estadoDe, lavandoEn, lugaresLibres, lugaresOcupados, textoLugares } from "./lugares";
import { vacio } from "./pruebas/locales";
import { carga, cargaVarios, de, estados } from "./pruebas/lugares";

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

describe("«Ya se termina»: libera el lugar y sigue en Lavando (S13)", () => {
  /** Local 2 lleno con dos esperando (A llegó antes que B) y Local 1 lleno con uno esperando (C). */
  function armado() {
    const dos = cargaVarios(vacio(), 2, 3);
    const a = carga(dos.e, 2);
    const b = carga(a.e, 2);
    const uno = cargaVarios(b.e, 1, 3);
    const c = carga(uno.e, 1);
    return { e: c.e, lavando: dos.ids, a: a.l.id, b: b.l.id, c: c.l.id };
  }

  it("el auto sigue en Lavando sin ocupar lugar, y entra el que espera hace más, solo de ese local", () => {
    const x = armado();
    const r = yaSeTermina(x.e, x.lavando[0]);
    expect(estadoDe(de(r, x.lavando[0]))).toBe("terminando");
    expect(de(r, x.lavando[0]).listo).toBeNull();
    expect(lavandoEn(r, 2).map((l) => l.id)).toContain(x.lavando[0]);
    expect(estados(r, [x.a, x.b, x.c])).toEqual(["lavando", "esperando", "esperando"]);
    // Empezó a lavarse ahora; `entro` sigue siendo cuando llegó.
    expect(de(r, x.a).empezo).toBe(r.ahora);
    expect(de(r, x.a).entro).toBe(de(x.e, x.a).entro);
    expect(lugaresOcupados(r, 2)).toBe(3);
    expect(lugaresOcupados(r, 1)).toBe(3);
  });

  it("ocupa lugar solo lo que se está lavando: sin nadie esperando, queda un lugar libre", () => {
    const lleno = cargaVarios(vacio(), 2, 3);
    const r = yaSeTermina(lleno.e, lleno.ids[1]);
    expect(lugaresOcupados(r, 2)).toBe(2);
    expect(lugaresLibres(r, 2)).toBe(1);
    expect(estadoDe(carga(r, 2).l)).toBe("lavando");
  });

  it("a uno que espera, que ya se termina o que ya está listo no le hace nada", () => {
    const x = armado();
    expect(yaSeTermina(x.e, x.a)).toBe(x.e);
    const terminando = yaSeTermina(x.e, x.lavando[0]);
    expect(yaSeTermina(terminando, x.lavando[0])).toBe(terminando);
    const listo = marcarListo(x.e, x.lavando[1]);
    expect(yaSeTermina(listo, x.lavando[1])).toBe(listo);
  });

  it("deshacer: vuelve a ocupar su lugar y el que había entrado vuelve a esperar, primero en la fila", () => {
    const x = armado();
    const r = deshacerYaSeTermina(yaSeTermina(x.e, x.lavando[0]), x.lavando[0]);
    expect(estados(r, [x.lavando[0], x.a, x.b])).toEqual(["lavando", "esperando", "esperando"]);
    expect(de(r, x.a).empezo).toBeUndefined();
    expect(esperandoEn(r, 2).map((l) => l.id)).toEqual([x.a, x.b]);
    expect(lugaresOcupados(r, 2)).toBe(3);
  });

  it("deshacer sobre uno que no se está terminando no hace nada", () => {
    const x = armado();
    expect(deshacerYaSeTermina(x.e, x.lavando[0])).toBe(x.e);
  });
});

describe("«Listo» también libera el lugar (S13)", () => {
  it("sobre uno que se está lavando, entra el que espera hace más en ese local", () => {
    const lleno = cargaVarios(vacio(), 2, 3);
    const a = carga(lleno.e, 2);
    const b = carga(a.e, 2);
    const r = marcarListo(b.e, lleno.ids[2]);
    expect(estados(r, [lleno.ids[2], a.l.id, b.l.id])).toEqual(["listo", "lavando", "esperando"]);
    expect(lugaresOcupados(r, 2)).toBe(3);
  });

  it("sobre uno que ya se termina no entra nadie más: ese lugar ya se había liberado", () => {
    const lleno = cargaVarios(vacio(), 2, 3);
    const a = carga(lleno.e, 2);
    const b = carga(a.e, 2);
    const terminando = yaSeTermina(b.e, lleno.ids[0]);
    const r = marcarListo(terminando, lleno.ids[0]);
    expect(estados(r, [lleno.ids[0], a.l.id, b.l.id])).toEqual(["listo", "lavando", "esperando"]);
  });

  it("a uno que espera no se le toca Listo: no hace nada", () => {
    const lleno = cargaVarios(vacio(), 2, 3);
    const a = carga(lleno.e, 2);
    expect(marcarListo(a.e, a.l.id)).toBe(a.e);
  });
});
