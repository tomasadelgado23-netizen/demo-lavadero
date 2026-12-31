import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GraficoGanancia, etiquetas } from "@/components/GraficoGanancia";
import { PantallaFinanzas } from "@/components/PantallaFinanzas";
import { finanzas, gananciaPorDia, inicioDelPeriodo } from "./finanzas";
import { DIA, pesos } from "./formato";
import { diaArmado } from "./pruebas/dia-armado";
import { HOY, nuevo, vacio } from "./pruebas/locales";
import { resumenEnNumeros } from "./resumen-21";
import { enlaceParaElegir } from "./telefono";
import type { Estado, Gasto } from "./tipos";

const HORA = 3_600_000;
const gasto = (id: string, hora: number, monto: number, local: Gasto["local"] = 1): Gasto => ({ id, local, concepto: id, monto, medio: "efectivo", categoria: "otro", hora });
const conGastos = (ahora: number, ...gastos: Gasto[]): Estado => ({ ...vacio(), ahora, gastos });

describe("la ganancia de cada día (menos es más, S12)", () => {
  it.each([1, 2, "ambos"] as const)("local %s: suma lo mismo que la ganancia del período, con un día por fecha", (local) => {
    for (const e of [nuevo(), diaArmado()])
      for (const periodo of ["hoy", "semana", "mes"] as const) {
        const serie = gananciaPorDia(e, local, periodo);
        expect(serie.reduce((t, d) => t + (d.ganancia ?? 0), 0)).toBe(finanzas(e, local, periodo).ganancia);
        const desde = inicioDelPeriodo(e.ahora, periodo);
        expect(serie.map((d) => d.dia)).toEqual(serie.map((_, i) => desde + i * DIA));
        expect(serie.at(-1)?.dia).toBe(HOY);
      }
  });

  it("un día sin cobros ni gastos queda en `null`; con gastos solos, en negativo", () => {
    // Martes 8/12 al jueves 10/12: gasto el lunes y el jueves.
    const e = conGastos(HOY + 2 * DIA + 12 * HORA, gasto("a", HOY - DIA + 10 * HORA, 3000), gasto("b", HOY + 2 * DIA + 23 * HORA, 500));
    expect(gananciaPorDia(e, 1, "semana").map((d) => d.ganancia)).toEqual([-3000, null, null, -500]);
    expect(gananciaPorDia(e, 2, "semana").map((d) => d.ganancia)).toEqual([null, null, null, null]);
  });

  it("un gasto de los dos locales cuenta solo en «ambos»", () => {
    const e = conGastos(HOY + 12 * HORA, gasto("a", HOY + HORA, 700, "ambos"));
    expect(gananciaPorDia(e, "ambos", "hoy")).toEqual([{ dia: HOY, ganancia: -700 }]);
    expect(gananciaPorDia(e, 1, "hoy")).toEqual([{ dia: HOY, ganancia: null }]);
  });
});

describe("el gráfico", () => {
  const dibujar = (valores: (number | null)[]) => renderToStaticMarkup(createElement(GraficoGanancia, { serie: valores.map((ganancia, i) => ({ dia: HOY + i * DIA, ganancia })) }));
  const cuenta = (html: string, que: RegExp) => html.match(que)?.length ?? 0;

  it("un punto por día con datos, unidos solo si son seguidos; el aislado se ve igual", () => {
    const html = dibujar([1000, 2000, null, -500]);
    expect(cuenta(html, /data-punto/g)).toBe(3);
    expect(cuenta(html, /data-tramo/g)).toBe(1);
    expect(html).toContain('aria-label="Ganancia por día: martes 8/12 $1.000, miércoles 9/12 $2.000, viernes 11/12 -$500"');
    expect(html).not.toContain("NaN");
  });
  it("con un solo día o sin datos no se dibuja: repetiría la cifra de arriba", () => {
    expect(dibujar([1000])).toBe("");
    expect(dibujar([null, null])).toBe("");
  });
  it("las etiquetas nunca pasan del máximo y siempre está la de hoy", () => {
    for (let n = 2; n <= 31; n++)
      for (const max of [3, 7, 10]) {
        const v = etiquetas(n, max);
        expect(v.size).toBeLessThanOrEqual(max);
        expect(v.has(n - 1)).toBe(true);
        if (n <= max) expect(v.size).toBe(n);
      }
  });
});

describe("Finanzas (S12)", () => {
  const dibujar = (e: Estado, local: 1 | 2 = 1) => renderToStaticMarkup(createElement(PantallaFinanzas, { estado: e, local }));
  it("la ganancia, el gráfico y cada total una sola vez", () => {
    const e = nuevo();
    const f = finanzas(e, 1, "semana");
    const visible = dibujar(e).replace(/<[^>]+>/g, " ");
    for (const total of [f.ingresos, f.gastos]) expect(visible.split(`${pesos(total)} `)).toHaveLength(2);
    expect(visible).toContain(pesos(f.ganancia));
    expect(visible).not.toMatch(/·|Resumen de las 21|No incluye/);
    expect(dibujar(e)).toContain("Ingresos menos los gastos y los sueldos cargados.");
    expect(dibujar(e)).toContain("Ganancia por día");
  });
  it("«Falta cobrar» solo si hay", () => {
    expect(dibujar(vacio())).not.toContain("Falta cobrar");
    expect(dibujar(diaArmado()).split("Falta cobrar")).toHaveLength(2);
  });
  it("«Mandar resumen por WhatsApp» abre el mismo mensaje de siempre", () => {
    const e = diaArmado();
    const href = enlaceParaElegir(resumenEnNumeros(e).texto).replaceAll("&", "&amp;").replaceAll("'", "&#x27;");
    expect(dibujar(e)).toContain(`href="${href}"`);
    expect(dibujar(e)).toContain("Mandar resumen por WhatsApp");
  });
});
