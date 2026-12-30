import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ContenidoFinanzas, HojaFinanzas } from "@/components/HojaFinanzas";
import { Opciones } from "@/components/Opciones";
import { PantallaFinanzas } from "@/components/PantallaFinanzas";
import { cargarGasto } from "./acciones/gastos";
import { finanzas, gananciaPorDia, inicioDelPeriodo } from "./finanzas";
import { diaCorto, fechaLarga, hora, pesos } from "./formato";
import { hojaDeFinanzas } from "./imprimir-finanzas";
import { buscarNodo, tocar, usar } from "./pruebas/tocar";
import { crearSemilla } from "./semilla";

const e = crearSemilla(Date.UTC(2026, 11, 9));

describe("hoja para imprimir Finanzas", () => {
  it("trae los números de la pantalla para el local y el período elegidos", () => {
    for (const local of [1, 2, "ambos"] as const) {
      for (const periodo of ["hoy", "semana", "mes"] as const) {
        const h = hojaDeFinanzas(e, local, periodo);
        const f = finanzas(e, local, periodo);
        expect(h).toMatchObject({ negocio: e.negocio, ganancia: f.ganancia, ingresos: f.ingresos, gastos: f.gastos, porCobrar: f.porCobrar, autos: f.autos, hora: hora(e.ahora) });
        expect(h.filasIngresos.reduce((t, x) => t + x.monto, 0)).toBe(f.ingresos);
        expect(h.filasGastos.reduce((t, x) => t + x.monto, 0)).toBe(f.gastos);
      }
    }
  });

  it("dice de qué local y de qué días es", () => {
    expect(hojaDeFinanzas(e, "ambos", "hoy")).toMatchObject({ local: "los dos locales", fecha: fechaLarga(e.ahora) });
    expect(hojaDeFinanzas(e, 1, "semana")).toMatchObject({ local: "Local 1", fecha: `Del ${diaCorto(inicioDelPeriodo(e.ahora, "semana"))} al ${diaCorto(e.ahora)}` });
    // El lunes, la semana es un solo día.
    expect(hojaDeFinanzas(crearSemilla(Date.UTC(2026, 11, 7)), 1, "semana").fecha).toBe(fechaLarga(Date.UTC(2026, 11, 7)));
  });

  it("la ganancia por día va en semana y mes, sin los días sin movimientos; en hoy, no", () => {
    expect(hojaDeFinanzas(e, 1, "hoy").porDia).toEqual([]);
    for (const periodo of ["semana", "mes"] as const) {
      expect(hojaDeFinanzas(e, 1, periodo).porDia).toEqual(gananciaPorDia(e, 1, periodo).filter((d) => d.ganancia !== null));
    }
  });

  it("un gasto de los dos locales sale solo en «Los dos locales», con su día a la vista", () => {
    const r = cargarGasto(e, { local: "ambos", concepto: "Contador", monto: "90000", medio: "transferencia", categoria: "otro", tipo: "fijo" });
    if (!r.ok) throw new Error("no cargó");
    const html = (local: 1 | "ambos") => renderToStaticMarkup(createElement(ContenidoFinanzas, { hoja: hojaDeFinanzas(r.estado, local, "hoy") }));
    expect(html("ambos")).toContain("Contador, de los dos locales");
    expect(html("ambos")).toContain(`${diaCorto(r.estado.ahora)}, Otro`);
    expect(html(1)).not.toContain("Contador");
  });

  it("la hoja dice ganancia, ingresos, gastos y lo que falta cobrar", () => {
    const h = hojaDeFinanzas(e, "ambos", "semana");
    const html = renderToStaticMarkup(createElement(ContenidoFinanzas, { hoja: h }));
    for (const texto of ["Finanzas de los dos locales", h.fecha, "Ganancia", pesos(h.ganancia), "Total de ingresos", pesos(h.ingresos), "Total de gastos", pesos(h.gastos), "Falta cobrar", "Ganancia por día"]) expect(html).toContain(texto);
  });

  it("Finanzas tiene el botón «Imprimir finanzas»", () => {
    expect(renderToStaticMarkup(createElement(PantallaFinanzas, { estado: e, local: 1 }))).toContain(">Imprimir finanzas</button>");
  });

  it("el botón imprime, y la hoja sigue el local y el período elegidos en pantalla", () => {
    const print = vi.fn();
    vi.stubGlobal("window", { print });
    try {
      const elegir = (nombre: string, valor: string) => (arbol: ReactNode) =>
        (buscarNodo(arbol, (n) => n.type === Opciones && n.props.nombre === nombre).props.alCambiar as (v: string) => void)(valor);
      const hoja = (arbol: ReactNode) => buscarNodo(arbol, (n) => n.type === HojaFinanzas).props;
      expect(hoja(usar(PantallaFinanzas, { estado: e, local: 1 }))).toMatchObject({ local: 1, periodo: "semana" });
      const arbol = usar(PantallaFinanzas, { estado: e, local: 1 }, elegir("finanzas-local", "ambos"), elegir("finanzas-periodo", "mes"));
      expect(hoja(arbol)).toMatchObject({ estado: e, local: "ambos", periodo: "mes" });
      tocar(arbol, "Imprimir finanzas");
      expect(print).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
