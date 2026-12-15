import { describe, expect, it } from "vitest";
import { cerrarDia, yaSeTermina } from "./acciones";
import { MINUTO } from "./formato";
import { estadoDe } from "./lugares";
import type { Estado } from "./tipos";
import { HOY, vacio } from "./pruebas/locales";
import { carga, de } from "./pruebas/lugares";

/**
 * «Ir a las 21 hs» con los estados de S13. Cada auto queda listo lo que tarda
 * su servicio después de empezar a lavarse (tradicional 30, premium 50), nunca
 * después de las 21. El que esperaba empieza cuando se libera el primer lugar
 * de su local, por orden de llegada; el que ya se termina, nunca antes de que
 * lo hayan dicho.
 */
const a = (horas: number, minutos = 0) => HOY + (horas * 60 + minutos) * MINUTO;
const A_LAS_21 = a(21);
/** Carga a la hora `momento` (cargar pasa un minuto). */
const cargaA = (e: Estado, momento: number, servicio = "tradicional", local: 1 | 2 = 2) => carga({ ...e, ahora: momento - MINUTO }, local, servicio);

/** Local 2: tres tradicionales que entran 17:00, 17:05 y 17:10 (listos 17:30, 17:35 y 17:40). */
function lleno() {
  const x = cargaA(vacio(), a(17));
  const y = cargaA(x.e, a(17, 5));
  const z = cargaA(y.e, a(17, 10));
  return { e: z.e, ids: [x.l.id, y.l.id, z.l.id] };
}

describe("«Ir a las 21 hs» con Esperando y «Ya se termina» (S13)", () => {
  it("el que espera empieza cuando se libera el primer lugar y queda listo lo que tarda su servicio", () => {
    const base = lleno();
    const p = cargaA(base.e, a(17, 20), "premium");
    expect(p.esperando).toBe(true);
    const cerrado = cerrarDia(p.e);
    expect(de(cerrado, base.ids[0]).listo).toBe(a(17, 30));
    expect(de(cerrado, p.l.id)).toMatchObject({ empezo: a(17, 30), listo: a(18, 20) });
    expect(estadoDe(de(cerrado, p.l.id))).toBe("listo");
  });

  it("dos que esperan, por orden de llegada: cada uno toma el lugar que se libera después", () => {
    const base = lleno();
    const p = cargaA(base.e, a(17, 20));
    const q = cargaA(p.e, a(17, 22));
    const cerrado = cerrarDia(q.e);
    expect(de(cerrado, p.l.id)).toMatchObject({ empezo: a(17, 30), listo: a(18) });
    expect(de(cerrado, q.l.id)).toMatchObject({ empezo: a(17, 35), listo: a(18, 5) });
  });

  it("el que espera no empieza antes de ahora: si los lugares «se liberaron» antes, empieza al cerrar", () => {
    const base = lleno();
    const p = cargaA(base.e, a(17, 20));
    const cerrado = cerrarDia({ ...p.e, ahora: a(19) });
    expect(de(cerrado, p.l.id)).toMatchObject({ empezo: a(19), listo: a(19, 30) });
  });

  it("el que ya se termina queda listo a su hora, y nunca antes de tocar «Ya se termina»", () => {
    const base = lleno();
    const temprano = cerrarDia(yaSeTermina({ ...base.e, ahora: a(17, 15) }, base.ids[0]));
    expect(de(temprano, base.ids[0]).listo).toBe(a(17, 30));
    const tarde = cerrarDia(yaSeTermina({ ...base.e, ahora: a(17, 44) }, base.ids[0]));
    expect(de(tarde, base.ids[0]).listo).toBe(a(17, 45));
  });

  it("el que esperó, ya lavándose, cuenta desde que empezó y no desde que llegó", () => {
    const base = lleno();
    const p = cargaA(base.e, a(17, 20), "premium");
    const entro = yaSeTermina({ ...p.e, ahora: a(17, 39) }, base.ids[0]);
    expect(de(entro, p.l.id).empezo).toBe(a(17, 40));
    expect(de(cerrarDia(entro), p.l.id).listo).toBe(a(18, 30));
  });

  it("con un solo lugar que se libera tarde, el que espera queda listo a las 21 como mucho", () => {
    const x = cargaA(vacio(), a(20), "superPremium");
    const conUno = { ...x.e, locales: { ...x.e.locales, 2: { ...x.e.locales[2], lugares: 1 } } };
    const p = cargaA(conUno, a(20, 10), "superPremium");
    expect(p.esperando).toBe(true);
    const cerrado = cerrarDia(p.e);
    expect(de(cerrado, x.l.id).listo).toBe(A_LAS_21);
    expect(de(cerrado, p.l.id).listo).toBeLessThanOrEqual(A_LAS_21);
    expect(de(cerrado, p.l.id).listo).toBeGreaterThanOrEqual(de(cerrado, p.l.id).empezo ?? 0);
  });
});
