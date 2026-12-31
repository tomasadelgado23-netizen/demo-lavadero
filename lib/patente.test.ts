// ============================================================
// Patente — normalización y formato (SPEC §7.5, CLAUDE.md "El historial
// vive en el vehículo")
// ============================================================
//
// Una sola regla para buscador, alta e importador. Todas las patentes de
// estos tests son inventadas.

import { describe, expect, it } from "vitest";

import { analizarPatente, normalizarPatente } from "./patente";

describe("normalizarPatente — mayúsculas, sin espacios, guiones ni puntos", () => {
  it("saca espacios y pasa a mayúsculas", () => {
    expect(normalizarPatente("ab 123 cd")).toBe("AB123CD");
  });

  it("saca guiones", () => {
    expect(normalizarPatente("abc-123")).toBe("ABC123");
  });

  it("saca puntos y espacios en los bordes", () => {
    expect(normalizarPatente(" a.b.1.2.3.c.d ")).toBe("AB123CD");
  });

  it("saca tabulaciones y espacios repetidos", () => {
    expect(normalizarPatente("\tAB  123\tCD\n")).toBe("AB123CD");
  });

  it("una patente ya normalizada no cambia", () => {
    expect(normalizarPatente("AB123CD")).toBe("AB123CD");
  });
});

describe("analizarPatente — los formatos que se cargan", () => {
  it("auto viejo AAA999", () => {
    expect(analizarPatente("abc 123")).toEqual({ normalizada: "ABC123", formato: "auto_viejo", error: null });
  });

  it("auto Mercosur AA999AA", () => {
    expect(analizarPatente("ab-123-cd")).toEqual({ normalizada: "AB123CD", formato: "auto_mercosur", error: null });
  });

  it("moto vieja 999AAA y moto Mercosur A999AAA", () => {
    expect(analizarPatente("123 abc")).toEqual({ normalizada: "123ABC", formato: "moto_vieja", error: null });
    expect(analizarPatente("a 123 bcd")).toEqual({ normalizada: "A123BCD", formato: "moto_mercosur", error: null });
  });
});

describe("analizarPatente — lo que no encaja frena la carga (S1, revisión del 14/12)", () => {
  const ERROR = "Revisá la patente. Auto o camioneta: AAA 000 o AA 000 AA. Moto: 000 AAA o A 000 AAA.";

  it.each(["12 abc", "a 123 bc", "ab 12 c", "ABC1234", "Q 7", "1234567"])("%j es inválida, normalizada igual", (entrada) => {
    expect(analizarPatente(entrada)).toEqual({ normalizada: normalizarPatente(entrada), formato: "invalida", error: ERROR });
  });

  it("un caracter que no es separador se conserva y la hace inválida", () => {
    expect(analizarPatente("ab/123/cd")).toEqual({ normalizada: "AB/123/CD", formato: "invalida", error: ERROR });
  });

  it("vacía tras normalizar pide la patente", () => {
    for (const entrada of ["", "   ", " - . "]) {
      expect(analizarPatente(entrada)).toEqual({ normalizada: "", formato: "vacia", error: "Falta la patente." });
    }
  });
});
