import { describe, expect, it } from "vitest";
import { CATALOGO_INICIAL, desglose, precioCon } from "./negocio";
import type { Catalogo } from "./tipos";

// Lista de Ezequiel: «With the 15% promo, the line items don't add up to the total.»
describe("desglose del precio con promo", () => {
  it("servicio más adicionales menos la promo da el total, peso por peso", () => {
    const d = desglose(CATALOGO_INICIAL, "premium", ["motor", "optica"], 15);
    expect(d).toEqual({ lista: 58000 + 20000 + 25000, rebaja: 15450, total: 87550 });
    expect(d.lista - d.rebaja).toBe(d.total);
    expect(d.total).toBe(precioCon(CATALOGO_INICIAL, "premium", ["motor", "optica"], 15));
  });

  it("cuando el porcentaje deja centavos, la resta sigue cerrando", () => {
    const raro: Catalogo = {
      ...CATALOGO_INICIAL,
      servicios: CATALOGO_INICIAL.servicios.map((s) => (s.id === "tradicional" ? { ...s, precio: 30033 } : s)),
    };
    const d = desglose(raro, "tradicional", [], 15);
    expect(d.lista - d.rebaja).toBe(d.total);
    expect(d.total).toBe(precioCon(raro, "tradicional", [], 15));
  });

  it("sin promo no hay rebaja", () => {
    expect(desglose(CATALOGO_INICIAL, "tradicional", [], null)).toEqual({ lista: 30000, rebaja: 0, total: 30000 });
  });
});
