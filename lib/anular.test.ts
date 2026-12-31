// QA de Ezequiel (23/12), S2: anular un lavado cargado por error y volver una etapa atrás.
// Anular no borra: el lavado queda guardado como anulado y sale de las colas, la caja y Finanzas.
import { describe, expect, it } from "vitest";
import { cobrar, editarCupos, editarHorario, pasarASecado } from "./acciones";
import { NO_CORRESPONDE, intentar, type Comando, type DatosDe, type TipoComando } from "./comandos";
import { cierreDelDia, paraRetirar, pendientesDe, porCobrarDe, resumenDelDia, sinCobrar } from "./consultas";
import { SERVICIO_DETAILING, detailingEn, esperandoDetailing } from "./detailing";
import { secadoEn } from "./etapas";
import { finanzas } from "./finanzas";
import { MINUTO } from "./formato";
import { esperandoEn, estadoDe, lavandoEn } from "./lugares";
import { PRIMERO_DESHACER_COBRO, anularLavado, etapaAnterior, textoAnular, volverEtapa } from "./acciones/anular";
import { vacio } from "./pruebas/locales";
import { carga, cargaVarios, de } from "./pruebas/lugares";
import type { Estado, LocalId } from "./tipos";
import { listoDeAntes, secarYListo } from "./pruebas/listo";

let n = 0;
/** Manda un comando un minuto después del reloj del estado, como lo haría la pantalla. */
const mandar = <T extends TipoComando>(e: Estado, tipo: T, datos: DatosDe<T>) =>
  intentar(e, { id: `qa${++n}`, tipo, datos, hora: e.ahora + MINUTO, local: 2 } as Comando);
const bien = (r: ReturnType<typeof intentar>): Estado => {
  if (!r.ok) throw new Error(r.motivo);
  return r.estado;
};
const conCupos = (e: Estado, local: LocalId, secado: string, detailing = "1") => {
  const r = editarCupos(e, local, { secado, detailing });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
};
const conLugares = (e: Estado, local: LocalId, lugares: string) => {
  const r = editarHorario(e, local, { abre: "9", cierra: "19", cerrados: [0], lugares });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
};
const ids = (ls: { id: string }[]) => ls.map((l) => l.id);

describe("anular un lavado (S2)", () => {
  it("el que se está lavando sale de Lavando, libera su lugar y entra el que espera; queda guardado como anulado", () => {
    const lleno = cargaVarios(vacio(), 2, 3);
    const espera = carga(lleno.e, 2);
    expect(estadoDe(espera.l)).toBe("esperando");

    const r = bien(mandar(espera.e, "anularLavado", { lavadoId: lleno.ids[0], motivo: "El cliente se fue" }));
    expect(ids(lavandoEn(r, 2))).toEqual([lleno.ids[1], lleno.ids[2], espera.l.id]);
    expect(esperandoEn(r, 2)).toEqual([]);
    expect(r.lavados.some((l) => l.id === lleno.ids[0])).toBe(false);
    expect(r.anulados).toEqual([{ ...de(espera.e, lleno.ids[0]), anulado: { hora: espera.e.ahora + MINUTO, motivo: "El cliente se fue" } }]);
  });

  it("sin motivo (o en blanco) se anula igual y no guarda motivo", () => {
    const { e, l } = carga(vacio(), 2);
    const r = bien(mandar(e, "anularLavado", { lavadoId: l.id, motivo: "   " }));
    expect(r.anulados?.[0].anulado).toEqual({ hora: e.ahora + MINUTO });
    expect(bien(mandar(e, "anularLavado", { lavadoId: l.id })).anulados?.[0].anulado).toEqual({ hora: e.ahora + MINUTO });
  });

  it("sale de Esperando y de Secado", () => {
    const lleno = cargaVarios(vacio(), 2, 3);
    const espera = carga(lleno.e, 2);
    const sinEspera = bien(mandar(espera.e, "anularLavado", { lavadoId: espera.l.id }));
    expect(esperandoEn(sinEspera, 2)).toEqual([]);
    expect(ids(lavandoEn(sinEspera, 2))).toEqual(lleno.ids);

    const secando = pasarASecado(lleno.e, lleno.ids[0]);
    expect(ids(secadoEn(secando, 2))).toEqual([lleno.ids[0]]);
    expect(secadoEn(bien(mandar(secando, "anularLavado", { lavadoId: lleno.ids[0] })), 2)).toEqual([]);
  });

  it("el que estaba para retirar sale de «Para retirar», de «Falta cobrar», de la caja, de Finanzas y del resumen", () => {
    const { e, ids: [a, b] } = cargaVarios(vacio(), 2, 2);
    const listos = secarYListo(secarYListo(e, a), b);
    const importe = de(listos, a).importe;
    expect(porCobrarDe(listos, 2)).toEqual({ autos: 2, total: 2 * importe });

    const r = bien(mandar(listos, "anularLavado", { lavadoId: a }));
    expect(ids(paraRetirar(r, 2))).toEqual([b]);
    expect(ids(sinCobrar(r))).toEqual([b]);
    expect(porCobrarDe(r, 2)).toEqual({ autos: 1, total: importe });
    expect(cierreDelDia(r).porCobrar).toBe(importe);
    expect(finanzas(r, 2, "hoy").porCobrar).toBe(importe);
    expect(resumenDelDia(r).autos).toBe(1);
    expect(pendientesDe(r, 2)).toBe(1);
  });

  it("un lavado cobrado no se anula: primero se deshace el cobro (no cambia nada)", () => {
    const { e, l } = carga(vacio(), 2);
    const cobrado = cobrar(secarYListo(e, l.id), l.id, "efectivo");
    expect(mandar(cobrado, "anularLavado", { lavadoId: l.id })).toEqual({ ok: false, motivo: "Primero deshacé el cobro." });
    expect(PRIMERO_DESHACER_COBRO).toBe("Primero deshacé el cobro.");

    const deshecho = bien(mandar(cobrado, "deshacerCobro", { lavadoId: l.id }));
    const r = bien(mandar(deshecho, "anularLavado", { lavadoId: l.id }));
    expect(cierreDelDia(r).cobrado).toBe(0);
    expect(finanzas(r, 2, "hoy").ingresos).toBe(0);
    expect(finanzas(r, 2, "hoy").porCobrar).toBe(0);
  });

  it("anular dos veces (o un lavado que no existe) no corresponde y no cambia nada", () => {
    const { e, l } = carga(vacio(), 2);
    const r = bien(mandar(e, "anularLavado", { lavadoId: l.id }));
    expect(mandar(r, "anularLavado", { lavadoId: l.id })).toEqual({ ok: false, motivo: NO_CORRESPONDE });
    expect(mandar(r, "anularLavado", { lavadoId: "no-existe" })).toEqual({ ok: false, motivo: NO_CORRESPONDE });
  });

  it("un detailing anulado libera su cupo y entra el que espera en detailing", () => {
    const uno = carga(vacio(), 1, SERVICIO_DETAILING);
    const dos = carga(uno.e, 1, SERVICIO_DETAILING);
    expect(ids(esperandoDetailing(dos.e, 1))).toEqual([dos.l.id]);
    const r = bien(mandar(dos.e, "anularLavado", { lavadoId: uno.l.id }));
    expect(ids(detailingEn(r, 1))).toEqual([dos.l.id]);
    expect(esperandoDetailing(r, 1)).toEqual([]);
  });

  it("llamada directa con un id que no existe: rechaza con «no corresponde», no devuelve el estado igual", () => {
    const { e } = carga(vacio(), 2);
    expect(anularLavado(e, "no-existe")).toEqual({ ok: false, errores: { lavado: NO_CORRESPONDE } });
    expect(volverEtapa(e, "no-existe")).toEqual({ ok: false, errores: { lavado: NO_CORRESPONDE } });
  });

  it("la patente anulada se puede volver a cargar (ya no está adentro)", () => {
    const { e, l } = carga(vacio(), 2);
    const r = bien(mandar(e, "anularLavado", { lavadoId: l.id }));
    const otra = mandar(r, "cargarAuto", { patente: l.patente, telefono: "3515559999", servicio: "tradicional", local: 2, nombre: "Otra" });
    expect(otra.ok).toBe(true);
  });

  it("la confirmación dice qué pasa", () => {
    expect(textoAnular("AB123CD")).toBe("¿Anular el lavado de AB123CD? Sale de la lista y de la caja.");
  });
});

describe("volver una etapa atrás (S2)", () => {
  it("de Secado a Lavando, si hay lugar", () => {
    const { e, ids: [a] } = cargaVarios(vacio(), 2, 1);
    const secando = pasarASecado(e, a);
    const r = bien(mandar(secando, "volverEtapa", { lavadoId: a }));
    expect(estadoDe(de(r, a))).toBe("lavando");
    expect(de(r, a).secado).toBeUndefined();
    expect(secadoEn(r, 2)).toEqual([]);
  });

  it("de Secado a Lavando con Lavando lleno: no vuelve y dice «Lavando lleno»", () => {
    const lleno = cargaVarios(vacio(), 2, 3);
    const secando = pasarASecado(lleno.e, lleno.ids[0]);
    const otra = carga(secando, 2);
    expect(estadoDe(otra.l)).toBe("lavando");
    expect(mandar(otra.e, "volverEtapa", { lavadoId: lleno.ids[0] })).toEqual({ ok: false, motivo: "Lavando lleno" });
  });

  it("de Listo a Secado si pasó por secado: sale de «Para retirar»", () => {
    const { e, ids: [a] } = cargaVarios(vacio(), 2, 1);
    const listo = secarYListo(pasarASecado(e, a), a);
    const r = bien(mandar(listo, "volverEtapa", { lavadoId: a }));
    expect(estadoDe(de(r, a))).toBe("secado");
    expect(de(r, a).listo).toBeNull();
    expect(paraRetirar(r, 2)).toEqual([]);
    expect(porCobrarDe(r, 2).autos).toBe(0);
  });

  it("de Listo a Secado con el secado lleno: dice «Secado lleno»", () => {
    const { e, ids: [a, b] } = cargaVarios(conCupos(vacio(), 2, "1"), 2, 2);
    const listo = pasarASecado(secarYListo(pasarASecado(e, a), a), b);
    expect(mandar(listo, "volverEtapa", { lavadoId: a })).toEqual({ ok: false, motivo: "Secado lleno" });
  });

  // Desde la reunión en Alvear todo auto del lavado pasa por secado: esto queda para los listos de antes.
  it("de Listo a Lavando si nunca pasó por secado (un listo de antes); con Lavando lleno, «Lavando lleno»", () => {
    const { e, ids: [a] } = cargaVarios(conLugares(vacio(), 2, "1"), 2, 1);
    const listo = listoDeAntes(e, a);
    const r = bien(mandar(listo, "volverEtapa", { lavadoId: a }));
    expect(estadoDe(de(r, a))).toBe("lavando");
    expect(de(r, a).avisado).toBeUndefined();

    const otro = carga(listo, 2);
    expect(estadoDe(otro.l)).toBe("lavando");
    expect(mandar(otro.e, "volverEtapa", { lavadoId: a })).toEqual({ ok: false, motivo: "Lavando lleno" });
  });

  it("de Lavando a Esperando no se puede, ni desde Esperando", () => {
    const lleno = cargaVarios(vacio(), 2, 3);
    const espera = carga(lleno.e, 2);
    expect(mandar(espera.e, "volverEtapa", { lavadoId: lleno.ids[0] })).toEqual({ ok: false, motivo: NO_CORRESPONDE });
    expect(mandar(espera.e, "volverEtapa", { lavadoId: espera.l.id })).toEqual({ ok: false, motivo: NO_CORRESPONDE });
  });

  it("llamada directa sin etapa anterior (lavando): rechaza con «no corresponde»", () => {
    const { e, l } = carga(vacio(), 2);
    expect(volverEtapa(e, l.id)).toEqual({ ok: false, errores: { lavado: NO_CORRESPONDE } });
  });

  it("un cobrado no vuelve: primero se deshace el cobro", () => {
    const { e, l } = carga(vacio(), 2);
    const cobrado = cobrar(secarYListo(e, l.id), l.id, "efectivo");
    expect(mandar(cobrado, "volverEtapa", { lavadoId: l.id })).toEqual({ ok: false, motivo: "Primero deshacé el cobro." });
  });

  it("un detailing listo vuelve a Detailing si hay cupo; si no, «Detailing lleno»", () => {
    const uno = carga(vacio(), 1, SERVICIO_DETAILING);
    const listo = secarYListo(uno.e, uno.l.id);
    const r = bien(mandar(listo, "volverEtapa", { lavadoId: uno.l.id }));
    expect(ids(detailingEn(r, 1))).toEqual([uno.l.id]);

    const otro = carga(listo, 1, SERVICIO_DETAILING);
    expect(ids(detailingEn(otro.e, 1))).toEqual([otro.l.id]);
    expect(mandar(otro.e, "volverEtapa", { lavadoId: uno.l.id })).toEqual({ ok: false, motivo: "Detailing lleno" });
  });

  it("el botón dice a qué etapa vuelve (sin botón donde no se puede)", () => {
    const { e, ids: [a, b] } = cargaVarios(vacio(), 2, 2);
    const secando = pasarASecado(e, a);
    expect(etapaAnterior(de(secando, b))).toBeNull();
    expect(etapaAnterior(de(secando, a))).toBe("Lavando");
    expect(etapaAnterior(de(secarYListo(secando, a), a))).toBe("Secado");
    expect(etapaAnterior(de(listoDeAntes(secando, b), b))).toBe("Lavando");
    const cobrado = cobrar(secarYListo(secando, b), b, "efectivo");
    expect(etapaAnterior(de(cobrado, b))).toBeNull();
    const det = carga(vacio(), 1, SERVICIO_DETAILING);
    expect(etapaAnterior(det.l)).toBeNull();
    expect(etapaAnterior(de(secarYListo(det.e, det.l.id), det.l.id))).toBe("Detailing");
    const lleno = cargaVarios(vacio(), 2, 3);
    expect(etapaAnterior(carga(lleno.e, 2).l)).toBeNull();
  });
});
