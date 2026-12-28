import { describe, expect, it } from "vitest";
import { arquear, cargarGasto, cerrarDia, cobrar, cargarAuto } from "./acciones";
import { cierreDelDia } from "./consultas";
import { pesos } from "./formato";
import { resumenDeAhora } from "./pruebas/caja";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado } from "./tipos";
import { secarYListo } from "./pruebas/listo";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);
const esperado = (e: Estado, i: 0 | 1) => cierreDelDia(e).locales[i].enCaja;

function contar(e: Estado, local: 1 | 2, contado: string, nota = "Nota de prueba") {
  const r = arquear(e, { local, contado, nota });
  if (!r.ok) throw new Error("no guardó el arqueo");
  return r.estado;
}

describe("arqueo (S14)", () => {
  it("si no coincide, pide la nota; si coincide, no", () => {
    const e = nuevo();
    const r = arquear(e, { local: 1, contado: String(esperado(e, 0) - 500), nota: "  " });
    expect(r).toEqual({ ok: false, errores: { nota: "No coincide: anotá por qué, por ejemplo «faltó cambio»." } });
    expect(arquear(e, { local: 1, contado: String(esperado(e, 0)), nota: "" }).ok).toBe(true);
  });

  it("contado igual al esperado: diferencia 0", () => {
    const e = nuevo();
    const a = cierreDelDia(contar(e, 1, String(esperado(e, 0)))).locales[0].arqueo;
    expect(a).toMatchObject({ contado: esperado(e, 0), diferencia: 0, hora: e.ahora });
  });

  it("contado menor: la diferencia dice cuánto falta, y se guarda la nota", () => {
    const e = nuevo();
    const a = cierreDelDia(contar(e, 2, `$ ${esperado(e, 1) - 1500}`, "  Faltó cambio  ")).locales[1].arqueo;
    expect(a).toMatchObject({ diferencia: -1500, nota: "Faltó cambio" });
    expect(cierreDelDia(e).locales[0].arqueo).toBeNull();
  });

  it("se guarda lo contado y lo que tenía que haber (QA total, S15); la diferencia se calcula", () => {
    const e = contar(nuevo(), 1, "100000");
    expect(Object.keys(e.arqueos[0]).sort()).toEqual(["contado", "esperado", "hora", "local", "nota"]);
    expect(e.arqueos[0].esperado).toBe(esperado(nuevo(), 0));
  });

  it("volver a contar pisa el arqueo anterior del local", () => {
    const e = contar(contar(nuevo(), 1, "100000"), 1, "120000");
    expect(e.arqueos.filter((a) => a.local === 1)).toHaveLength(1);
    expect(cierreDelDia(e).locales[0].arqueo?.contado).toBe(120000);
  });

  it("sin monto no guarda y dice qué falta", () => {
    const r = arquear(nuevo(), { local: 1, contado: " ", nota: "" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores.contado).toBeTruthy();
  });

  it.each(["1500,50", "-2000", "999999999999"])("con %j no guarda y lo dice (bug QA 1)", (contado) => {
    const r = arquear(nuevo(), { local: 1, contado, nota: "" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores.contado).toBeTruthy();
  });

  it("un cobro en efectivo después del arqueo avisa que hay que volver a contar", () => {
    const r = cargarAuto(nuevo(), { patente: "AB123CD", telefono: "3515551234", servicio: "premium", local: 1, nombre: "Rita Benítez" });
    if (!r.ok) throw new Error("no cargó");
    const lavado = r.estado.lavados.at(-1) as Lavado;
    const listo = secarYListo(r.estado, lavado.id);
    const contado = contar(listo, 1, String(esperado(listo, 0)));
    expect(cierreDelDia(contado).locales[0].arqueo?.cambioDespues).toBe(false);
    const cobrado = cobrar({ ...contado, ahora: contado.ahora + 60_000 }, lavado.id, "efectivo");
    expect(cierreDelDia(cobrado).locales[0].arqueo?.cambioDespues).toBe(true);
  });

  it("un gasto por transferencia después del arqueo no cambia la diferencia", () => {
    const e = contar(nuevo(), 1, String(esperado(nuevo(), 0)));
    const r = cargarGasto({ ...e, ahora: e.ahora + 60_000 }, { local: 1, concepto: "Luz", monto: "5000", medio: "transferencia", categoria: "servicios" });
    if (!r.ok) throw new Error("no guardó");
    expect(cierreDelDia(r.estado).locales[0].arqueo).toMatchObject({ diferencia: 0, cambioDespues: false });
  });
});

describe("el arqueo llega al dueño (S15)", () => {
  it("el resumen trae cuánto falta en lo contado; que el otro no contó, recién a las 21 (S6)", () => {
    const e = nuevo();
    const contado = contar(e, 1, String(esperado(e, 0) - 2000));
    const texto = resumenDeAhora(contado);
    expect(texto).toContain(`Local 1: ${pesos(esperado(e, 0))} en caja · faltan ${pesos(2000)} (Nota de prueba)`);
    expect(texto).not.toContain("todavía no contó");
    const alCerrar = cerrarDia(contado, true).chatDueno.at(-1)?.texto ?? "";
    expect(alCerrar).toMatch(/Local 2: [^\n]*· todavía no contó la caja/);
    expect(alCerrar).not.toMatch(/Local 1: [^\n]*todavía no contó la caja/);
  });

  it("si lo contado coincide, lo dice", () => {
    const e = nuevo();
    expect(resumenDeAhora(contar(e, 2, String(esperado(e, 1))))).toContain(`Local 2: ${pesos(esperado(e, 1))} en caja · contada, coincide`);
  });

  it("el reporte de las 21 trae la caja de cada local, igual que la pantalla", () => {
    const e = cerrarDia(contar(nuevo(), 1, "100000"), true);
    const reporte = e.chatDueno[0].texto.split("\n");
    const [uno, dos] = cierreDelDia(e).locales;
    const diferencia = uno.arqueo?.diferencia ?? 0;
    expect(reporte).toContain(
      `Local 1: ${pesos(uno.enCaja)} en caja · ${diferencia < 0 ? "faltan" : "sobran"} ${pesos(Math.abs(diferencia))} (Nota de prueba)`,
    );
    expect(reporte).toContain(`Local 2: ${pesos(dos.enCaja)} en caja · todavía no contó la caja`);
  });
});
