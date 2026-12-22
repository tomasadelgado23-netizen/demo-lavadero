// QA de Ezequiel (23/12), T1. Datos inventados.
import { describe, expect, it } from "vitest";
import { telefonoAlCambiarPatente } from "@/components/usarBorradorAuto";
import { cargarGasto, cerrarDia } from "./acciones";
import { finanzas } from "./finanzas";
import { DIA } from "./formato";
import { HOY } from "./pruebas/acciones";
import { nuevo } from "./pruebas/acciones";
import { a, diaArmado } from "./pruebas/dia-armado";
import { resumenEnNumeros } from "./resumen-21";

describe("S5: corregir una patente que ya está adentro no borra el celular escrito", () => {
  const e = nuevo();
  const otro = e.clientes[3];
  const duplicada = otro.autos[0];

  it("con el celular escrito, la patente del otro trae su teléfono y al corregirla vuelve el escrito", () => {
    const conOtro = telefonoAlCambiarPatente(e, { patente: "AB 123 C", telefono: "351 555 9999", escrito: "351 555 9999" }, duplicada);
    expect(conOtro).toBe(otro.telefono);
    expect(telefonoAlCambiarPatente(e, { patente: duplicada, telefono: conOtro, escrito: "351 555 9999" }, "AB 123 CD")).toBe("351 555 9999");
  });

  it("si el encargado escribió el celular después de la patente duplicada, lo conserva al corregir", () => {
    expect(telefonoAlCambiarPatente(e, { patente: duplicada, telefono: otro.telefono, escrito: otro.telefono }, "AB 123 CD")).toBe(otro.telefono);
  });

  it("sin nada escrito a mano, el teléfono del otro cliente se va (el aviso le llegaría a otro)", () => {
    expect(telefonoAlCambiarPatente(e, { patente: duplicada, telefono: otro.telefono, escrito: "" }, "AB 123 CD")).toBe("");
  });

  it("con una patente desconocida, el teléfono queda como está", () => {
    expect(telefonoAlCambiarPatente(e, { patente: "AB 123 C", telefono: "351 555 9999", escrito: "351 555 9999" }, "AB 123 CD")).toBe("351 555 9999");
  });
});

describe("S7: el resumen de las 21 dice «Así va» antes de las 21 y «Así cerró» desde las 21", () => {
  it("a las 18 el día todavía no cerró: «Así va el martes 8/12»", () => {
    const e = { ...diaArmado(), ahora: a(18) };
    expect(resumenEnNumeros(e).texto.split("\n")[0]).toMatch(/^Así va el martes 8\/12: /);
  });

  it("a las 20:59 sigue «Así va»", () => {
    expect(resumenEnNumeros({ ...diaArmado(), ahora: a(20, 59) }).texto).toMatch(/^Así va el martes 8\/12: /);
  });

  it("a las 21 en punto y con el día cerrado: «Así cerró el martes 8/12»", () => {
    expect(resumenEnNumeros({ ...diaArmado(), ahora: a(21) }).texto).toMatch(/^Así cerró el martes 8\/12: /);
    expect(cerrarDia(diaArmado(), true).chatDueno[0].texto).toMatch(/^Así cerró el martes 8\/12: /);
  });
});

describe("S10: un gasto recién cargado aparece en Finanzas sin recargar", () => {
  // La pantalla mira el reloj cada 15 s: el gasto lleva la hora del comando, unos segundos después de `ahora`.
  const pantalla = HOY + 15 * 3_600_000;
  const cargado = (() => {
    const r = cargarGasto({ ...nuevo(), ahora: pantalla + 10_000 }, { tipo: "diario", local: 1, medio: "efectivo", monto: "5000", concepto: "Shampoo", categoria: "insumos" });
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    return { ...r.estado, ahora: pantalla };
  })();
  const antes = finanzas({ ...nuevo(), ahora: pantalla }, 1, "semana").gastos;

  it.each(["hoy", "semana", "mes"] as const)("en «%s» suma el gasto aunque el reloj de la pantalla vaya 10 s atrás", (periodo) => {
    expect(finanzas(cargado, 1, periodo).gastos - finanzas({ ...nuevo(), ahora: pantalla }, 1, periodo).gastos).toBe(5000);
  });

  it("en «Los dos» también, y la ganancia baja lo mismo", () => {
    const sin = finanzas({ ...nuevo(), ahora: pantalla }, "ambos", "semana");
    const con = finanzas(cargado, "ambos", "semana");
    expect(con.gastos - sin.gastos).toBe(5000);
    expect(sin.ganancia - con.ganancia).toBe(5000);
  });

  it("lo de mañana no cuenta todavía", () => {
    const r = cargarGasto({ ...nuevo(), ahora: pantalla + DIA }, { tipo: "diario", local: 1, medio: "efectivo", monto: "5000", concepto: "Shampoo", categoria: "insumos" });
    if (!r.ok) throw new Error("no cargó");
    expect(finanzas({ ...r.estado, ahora: pantalla }, 1, "semana").gastos).toBe(antes);
  });
});
