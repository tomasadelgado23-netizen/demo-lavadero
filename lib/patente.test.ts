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

describe("analizarPatente — los dos formatos que se cargan", () => {
  it("auto viejo AAA999", () => {
    expect(analizarPatente("abc 123")).toEqual({ normalizada: "ABC123", formato: "auto_viejo", error: null });
  });

  it("auto Mercosur AA999AA", () => {
    expect(analizarPatente("ab-123-cd")).toEqual({ normalizada: "AB123CD", formato: "auto_mercosur", error: null });
  });
});

describe("analizarPatente — lo que no encaja frena la carga (S1, revisión del 14/12)", () => {
  const ERROR = "La patente tiene que ser como AAA 000 o AA 000 AA.";

  it.each(["123 abc", "a 123 bcd", "ab 12 c", "ABC1234", "Q 7", "1234567"])("%j es inválida, normalizada igual", (entrada) => {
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
