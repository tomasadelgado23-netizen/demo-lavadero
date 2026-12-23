// Reunión del 16/12: hora de salida (S5) y modelo del auto (S6), los dos
// opcionales al cargar. La demo de prueba arranca a las 17:30.
import { describe, expect, it } from "vitest";
import { cargarAuto, type DatosAuto } from "./acciones";
import { cuposDe, pasarASecado, secadoEn } from "./etapas";
import { MINUTO, inicioDelDia } from "./formato";
import { esperandoEn, hacerLugar, lavandoEn } from "./lugares";
import { vacio } from "./pruebas/locales";
import { cargaVarios, de } from "./pruebas/lugares";
import { crearSemilla } from "./semilla";
import { ERROR_MODELO, ERROR_SALIDA, buscarAdentro, porSalida, textoSalida } from "./salida";
import type { Estado, Lavado } from "./tipos";
import { secarYListo } from "./pruebas/listo";

let n = 0;
const datos = (cambio: Partial<DatosAuto> = {}): DatosAuto => {
  const k = n++;
  return {
    patente: `AF${String(100 + k).padStart(3, "0")}GH`, telefono: `35155530${String(k % 100).padStart(2, "0")}`,
    servicio: "tradicional", local: 1, nombre: `Cliente ${k}`, ...cambio,
  };
};
function cargado(e: Estado, cambio: Partial<DatosAuto> = {}) {
  const r = cargarAuto(e, datos(cambio));
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, l: r.estado.lavados.at(-1) as Lavado };
}
const aLas = (e: Estado, h: number, m = 0) => inicioDelDia(e.ahora) + (h * 60 + m) * MINUTO;

describe("hora de salida al cargar (S5)", () => {
  it("se guarda como la hora de hoy en que lo retira", () => {
    const e = vacio();
    expect(cargado(e, { salida: "18:30" }).l.salida).toBe(aLas(e, 18, 30));
    expect(cargado(e, { salida: "9:05" }).l.salida).toBe(aLas(e, 9, 5));
  });

  it("es opcional: vacía o sin tocar no guarda nada", () => {
    expect("salida" in cargado(vacio(), { salida: "  " }).l).toBe(false);
    expect("salida" in cargado(vacio()).l).toBe(false);
  });

  it.each(["25:00", "18:75", "mañana", "1830"])("con «%s» no carga, dice cómo escribirla y no toca nada", (salida) => {
    const e = vacio();
    const antes = structuredClone(e);
    expect(cargarAuto(e, datos({ salida }))).toEqual({ ok: false, errores: { salida: ERROR_SALIDA } });
    expect(ERROR_SALIDA).toBe("La hora de salida tiene que ser como 18:30.");
    expect(e).toEqual(antes);
  });

  it("la tarjeta dice a qué hora sale, y si ya pasó, que está atrasado", () => {
    const e = vacio();
    const { l } = cargado(e, { salida: "18:30" });
    expect(textoSalida(l, e.ahora)).toBe("sale 18:30");
    expect(textoSalida(l, aLas(e, 18, 31))).toBe("sale 18:30 · atrasado");
    expect(textoSalida(cargado(e).l, e.ahora)).toBeNull();
  });

  it("la vista por salida ordena por hora, deja los sin hora al final (por llegada) y marca los atrasados", () => {
    const a = cargado(vacio(), { salida: "19:00", modelo: "Gol" });
    const b = cargado(a.e, { modelo: "Mobi" });
    const c = cargado(b.e, { salida: "17:00", modelo: "Corolla" });
    const d = cargado(c.e);
    const lista = porSalida(d.e, 1);
    expect(lista.map((x) => [x.lavado.modelo ?? null, x.atrasado, x.etapa])).toEqual([
      ["Corolla", true, "lavando"],
      ["Gol", false, "lavando"],
      ["Mobi", false, "lavando"],
      [null, false, "esperando"],
    ]);
  });

  it("muestra los de Esperando, Lavando y Secado; no los listos ni los de otro local", () => {
    const { e, ids } = cargaVarios(vacio(), 1, 3);
    const r = secarYListo(pasarASecado(e, ids[0]), ids[1]);
    const otro = cargado(r, { local: 2, salida: "18:00" });
    expect(porSalida(otro.e, 1).map((x) => [x.lavado.id, x.etapa])).toEqual([[ids[0], "secado"], [ids[2], "lavando"]]);
  });

  it("la fila de espera entra por hora de salida y, sin hora, por orden de llegada", () => {
    const lleno = cargaVarios(vacio(), 1, 3);
    const sinHora = cargado(lleno.e);
    const tarde = cargado(sinHora.e, { salida: "20:00" });
    const temprano = cargado(tarde.e, { salida: "19:00" });
    const otroSinHora = cargado(temprano.e);
    expect(esperandoEn(otroSinHora.e, 1).map((l) => l.id)).toEqual([temprano.l.id, tarde.l.id, sinHora.l.id, otroSinHora.l.id]);
    const r = hacerLugar(secarYListo(otroSinHora.e, lleno.ids[0]), 1);
    expect(lavandoEn(r, 1).map((l) => l.id)).toContain(temprano.l.id);
    expect(de(r, sinHora.l.id).esperando).toBe(true);
  });
});

describe("modelo al cargar (S6)", () => {
  it("se guarda como texto libre, sin espacios de más", () => {
    expect(cargado(vacio(), { modelo: "  Fiat   Mobi " }).l.modelo).toBe("Fiat Mobi");
  });

  it("es opcional: vacío no guarda nada", () => {
    expect("modelo" in cargado(vacio(), { modelo: " " }).l).toBe(false);
  });

  it("más de 30 letras no carga y no toca nada", () => {
    const e = vacio();
    const antes = structuredClone(e);
    expect(cargarAuto(e, datos({ modelo: "x".repeat(31) }))).toEqual({ ok: false, errores: { modelo: ERROR_MODELO } });
    expect(ERROR_MODELO).toBe("El modelo va corto: hasta 30 letras.");
    expect(e).toEqual(antes);
  });

  it("se busca entre los autos del local por modelo (sin importar mayúsculas ni acentos) o por patente", () => {
    const a = cargado(vacio(), { modelo: "Peugeot 208" });
    const b = cargado(a.e, { modelo: "Citroën C3" });
    const c = cargado(b.e, { modelo: "Gol", local: 2 });
    expect(buscarAdentro(c.e, 1, "peugeot").map((l) => l.id)).toEqual([a.l.id]);
    expect(buscarAdentro(c.e, 1, "citroen").map((l) => l.id)).toEqual([b.l.id]);
    expect(buscarAdentro(c.e, 1, `${b.l.patente.slice(0, 2)} ${b.l.patente.slice(2)}`.toLowerCase()).map((l) => l.id)).toEqual([b.l.id]);
    expect(buscarAdentro(c.e, 1, "gol")).toEqual([]);
    expect(buscarAdentro(c.e, 1, "").map((l) => l.id)).toEqual([a.l.id, b.l.id]);
  });
});

describe("los datos de ejemplo (reunión 16/12)", () => {
  const HOY = Date.UTC(2026, 11, 8);

  it("los autos tienen modelo, algunos de los de adentro dicen a qué hora salen y hay alguno atrasado", () => {
    const e = crearSemilla(HOY);
    expect(e.lavados.every((l) => typeof l.modelo === "string" && l.modelo !== "")).toBe(true);
    const adentro = e.lavados.filter((l) => l.listo === null);
    expect(adentro.some((l) => l.salida !== undefined)).toBe(true);
    expect(adentro.some((l) => l.salida === undefined)).toBe(true);
    expect([...porSalida(e, 1), ...porSalida(e, 2)].some((x) => x.atrasado)).toBe(true);
  });

  it("hay autos en secado, sin pasar el cupo de ningún local", () => {
    const e = crearSemilla(HOY);
    expect(secadoEn(e, 1).length + secadoEn(e, 2).length).toBeGreaterThan(0);
    for (const local of [1, 2] as const) expect(secadoEn(e, local).length).toBeLessThanOrEqual(cuposDe(e, local).secado);
  });

  it("las transferencias dicen a qué cuenta entraron, alternando Santander y Mercado Pago", () => {
    const cuentas = new Set(crearSemilla(HOY).lavados.flatMap((l) => (l.cobro?.medio === "transferencia" ? [l.cobro.cuenta] : [])));
    expect([...cuentas].sort()).toEqual(["Mercado Pago", "Santander"]);
  });

  it("los gastos dicen si son del día o costo fijo: la luz es fijo", () => {
    const { gastos } = crearSemilla(HOY);
    expect(gastos.every((g) => g.tipo === "diario" || g.tipo === "fijo")).toBe(true);
    expect(gastos.filter((g) => g.concepto === "Luz").every((g) => g.tipo === "fijo")).toBe(true);
    expect(gastos.filter((g) => g.concepto === "Viandas del personal").every((g) => g.tipo === "diario")).toBe(true);
  });

  it("armada con un «hoy» que no es medianoche, no se rompe", () => {
    expect(() => crearSemilla(HOY + 18 * 3_600_000)).not.toThrow();
  });
});
