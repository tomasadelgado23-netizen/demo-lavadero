// QA de Ezequiel (23/12): S3 (transferencia sin cuentas), S4 («Pendientes» del selector
// de locales) y S6 (la promo del día en el cobro). Lo que decide la pantalla, puro.
import { describe, expect, it } from "vitest";
import { cobrar, crearPromo, pasarASecado, terminarPromo } from "./acciones";
import { anularLavado } from "./acciones/anular";
import { NOTA_PROMO_NUEVOS, pendientesDe, promoNoAplicada } from "./consultas";
import { AYUDA_SIN_CUENTAS, PREGUNTA_SIN_CUENTAS, pideConfirmarSinCuenta } from "./cuentas";
import { SERVICIO_DETAILING } from "./detailing";
import { MINUTO, inicioDelDia } from "./formato";
import { proyeccion } from "./proyeccion";
import { vacio } from "./pruebas/locales";
import { carga, cargaVarios, de } from "./pruebas/lugares";
import type { Estado } from "./tipos";
import { secarYListo } from "./pruebas/listo";

const bien = (r: { ok: true; estado: Estado } | { ok: false; errores: unknown }): Estado => {
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
};
const masTarde = (e: Estado, minutos: number): Estado => ({ ...e, ahora: e.ahora + minutos * MINUTO });

describe("transferencia sin cuentas cargadas (S3)", () => {
  it("con cero cuentas, «Transferencia» pide confirmar; con cuentas o con otro medio, no", () => {
    expect(pideConfirmarSinCuenta("transferencia", [])).toBe(true);
    expect(pideConfirmarSinCuenta("transferencia", ["Galicia"])).toBe(false);
    for (const medio of ["efectivo", "debito", "credito"] as const) expect(pideConfirmarSinCuenta(medio, [])).toBe(false);
  });

  it("la pregunta y la ayuda dicen qué pasa y dónde se cargan", () => {
    expect(PREGUNTA_SIN_CUENTAS).toBe("No hay cuentas cargadas. ¿Cobrar igual sin cuenta?");
    expect(AYUDA_SIN_CUENTAS).toBe("Las cuentas se cargan en Ajustes → Cuentas.");
  });
});

describe("«Pendientes» del selector de locales (S4)", () => {
  it("cuenta los autos activos sin cobrar del local: adentro, para retirar y detailing; no los cobrados, los anulados ni los del otro local", () => {
    const { e, ids } = cargaVarios(vacio(), 1, 6);
    const [lavando, secado, listo, cobrado, anulado] = ids;
    let x = pasarASecado(e, secado);
    x = secarYListo(x, listo);
    x = cobrar(secarYListo(x, cobrado), cobrado, "efectivo");
    x = bien(anularLavado(x, anulado));
    const det = carga(x, 1, SERVICIO_DETAILING);
    const detEspera = carga(det.e, 1, SERVICIO_DETAILING); // espera cupo
    const otro = carga(detEspera.e, 2);
    const final = otro.e;
    expect(de(final, lavando).listo).toBeNull();
    // lavando ×2 (ids[0] y ids[5]), secado, listo, detailing adentro y el que espera detailing.
    expect(pendientesDe(final, 1)).toBe(6);
    expect(pendientesDe(final, 2)).toBe(1);
    expect(pendientesDe(vacio(), 1)).toBe(0);
  });

  it("los avisos de Notificaciones no cuentan como autos pendientes", () => {
    const e = vacio();
    const conAviso: Estado = {
      ...e,
      locales: { ...e.locales, 1: { ...e.locales[1], avisos: [{ id: "a", clienteId: "c", tipo: "baja", texto: "", hora: 0, resuelto: false }] } },
    };
    expect(pendientesDe(conAviso, 1)).toBe(0);
  });
});

describe("la promo del día en el cobro (S6)", () => {
  it("avisa si hay una promo «Un día» de hoy y el auto se cargó antes de activarla", () => {
    const antes = carga(vacio(), 1);
    const conPromo = bien(crearPromo(masTarde(antes.e, 30), 1, { tipo: "unDia", dia: inicioDelDia(antes.e.ahora), descuento: 20 }, "promo"));
    expect(conPromo.locales[1].promos[0].desde).toBe(antes.e.ahora + 30 * MINUTO);
    const despues = carga(masTarde(conPromo, 5), 1);

    expect(promoNoAplicada(despues.e, de(despues.e, antes.l.id))).toBe(true);
    expect(promoNoAplicada(despues.e, despues.l)).toBe(false);
    expect(despues.l.importe).toBeLessThan(antes.l.importe);
    expect(NOTA_PROMO_NUEVOS).toBe("La promo de hoy aplica a los autos cargados desde que se activó.");
  });

  it("re-crear la promo del mismo día no le pone la nota a los que ya tuvieron el descuento", () => {
    const sinPromo = carga(vacio(), 1);
    const hoy = inicioDelDia(sinPromo.e.ahora);
    const primera = bien(crearPromo(masTarde(sinPromo.e, 30), 1, { tipo: "unDia", dia: hoy, descuento: 20 }, "p1"));
    const conDescuento = carga(masTarde(primera, 5), 1);
    expect(conDescuento.l.importe).toBeLessThan(sinPromo.l.importe);
    const segunda = bien(crearPromo(masTarde(conDescuento.e, 30), 1, { tipo: "unDia", dia: hoy, descuento: 20 }, "p2"));
    expect(segunda.locales[1].promos.map((p) => p.id)).toEqual(["p2"]);

    expect(promoNoAplicada(segunda, de(segunda, conDescuento.l.id))).toBe(false);
    expect(promoNoAplicada(segunda, de(segunda, sinPromo.l.id))).toBe(true);
  });

  it("no avisa sin promo, con la promo terminada, con la promo de otro día o de otro local, ni con otro tipo de promo", () => {
    const antes = carga(vacio(), 1);
    const hoy = inicioDelDia(antes.e.ahora);
    const tarde = masTarde(antes.e, 30);
    const l = antes.l;
    expect(promoNoAplicada(tarde, l)).toBe(false);

    const conPromo = bien(crearPromo(tarde, 1, { tipo: "unDia", dia: hoy, descuento: 20 }, "promo"));
    expect(promoNoAplicada(terminarPromo(conPromo, 1, "promo"), l)).toBe(false);
    expect(promoNoAplicada(bien(crearPromo(tarde, 1, { tipo: "unDia", dia: hoy + 24 * 60 * MINUTO, descuento: 20 }, "p")), l)).toBe(false);
    expect(promoNoAplicada(bien(crearPromo(tarde, 2, { tipo: "unDia", dia: hoy, descuento: 20 }, "p")), l)).toBe(false);
    expect(promoNoAplicada(bien(crearPromo(tarde, 1, { tipo: "segundoAuto", descuento: 20 }, "p")), l)).toBe(false);
  });

  it("una promo guardada antes (sin hora de activación) avisa solo a los cargados antes de ese día", () => {
    const ayer = carga(vacio(), 1);
    const hoy = masTarde(ayer.e, 24 * 60);
    const conVieja: Estado = { ...hoy, locales: { ...hoy.locales, 1: { ...hoy.locales[1], promos: [{ id: "v", tipo: "unDia", dia: inicioDelDia(hoy.ahora), descuento: 10 }] } } };
    expect(promoNoAplicada(conVieja, ayer.l)).toBe(true);
    const deHoy = carga(conVieja, 1);
    expect(promoNoAplicada(deHoy.e, deHoy.l)).toBe(false);
  });
});

describe("proyección de los anulados (S2)", () => {
  it("el encargado recibe solo los anulados de su local", () => {
    const uno = carga(vacio(), 1);
    const dos = carga(uno.e, 2);
    const e = bien(anularLavado(bien(anularLavado(dos.e, uno.l.id)), dos.l.id));
    expect(proyeccion(e, 1).anulados?.map((l) => l.id)).toEqual([uno.l.id]);
    expect(proyeccion(e, 2).anulados?.map((l) => l.id)).toEqual([dos.l.id]);
    expect(proyeccion(e, "dueno").anulados?.length).toBe(2);
  });
});
