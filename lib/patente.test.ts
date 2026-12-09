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

describe("analizarPatente — los cuatro formatos válidos", () => {
  it("auto viejo AAA999", () => {
    expect(analizarPatente("abc 123")).toEqual({
      normalizada: "ABC123",
      formato: "auto_viejo",
      advertencia: null,
    });
  });

  it("auto Mercosur AA999AA", () => {
    expect(analizarPatente("ab-123-cd")).toEqual({
      normalizada: "AB123CD",
      formato: "auto_mercosur",
      advertencia: null,
    });
  });

  it("moto vieja 999AAA", () => {
    expect(analizarPatente("123 abc")).toEqual({
      normalizada: "123ABC",
      formato: "moto_vieja",
      advertencia: null,
    });
  });

  it("moto Mercosur A999AAA", () => {
    expect(analizarPatente("a 123 bcd")).toEqual({
      normalizada: "A123BCD",
      formato: "moto_mercosur",
      advertencia: null,
    });
  });
});

describe("analizarPatente — lo que no encaja se advierte, no se bloquea", () => {
  it("un formato raro devuelve la patente normalizada igual, con advertencia", () => {
    const resultado = analizarPatente("ab 12 c");
    expect(resultado.normalizada).toBe("AB12C");
    expect(resultado.formato).toBe("otro");
    expect(resultado.advertencia).toMatch(/formato/i);
  });

  it("un caracter que no es separador se conserva y se advierte", () => {
    const resultado = analizarPatente("ab/123/cd");
    expect(resultado.normalizada).toBe("AB/123/CD");
    expect(resultado.formato).toBe("otro");
    expect(resultado.advertencia).not.toBeNull();
  });

  it("demasiado larga para cualquier formato es «otro»", () => {
    expect(analizarPatente("ABC1234").formato).toBe("otro");
  });

  it("vacía tras normalizar se indica explícitamente", () => {
    for (const entrada of ["", "   ", " - . "]) {
      const resultado = analizarPatente(entrada);
      expect(resultado.normalizada).toBe("");
      expect(resultado.formato).toBe("vacia");
      expect(resultado.advertencia).toMatch(/vac[ií]a/i);
    }
  });
});
