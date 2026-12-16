import { describe, expect, it } from "vitest";
import { efectoDelGasto } from "./consultas";
import { diaSinContar } from "./pruebas/dia-armado";

/** En el día armado, el Local 1 tiene $52.000 en caja y el g1 es «Shampoo», $8.000 en efectivo. */
describe("la nota de la hoja de gasto: si sale de la caja (S23)", () => {
  const e = diaSinContar();

  it("en efectivo del local, cuánto queda en la caja", () => {
    expect(efectoDelGasto(e, 1, { local: 1, monto: "2.000", medio: "efectivo" }, null)).toBe("Sale de la caja: quedan $50.000 en efectivo.");
  });

  it("en efectivo sin monto todavía (o un monto que no se lee), de qué caja sale", () => {
    expect(efectoDelGasto(e, 1, { local: 1, monto: "", medio: "efectivo" }, null)).toBe("Sale de la caja de Local 1.");
    expect(efectoDelGasto(e, 1, { local: 1, monto: "12,50", medio: "efectivo" }, null)).toBe("Sale de la caja de Local 1.");
  });

  it("con transferencia o tarjeta no sale de la caja", () => {
    expect(efectoDelGasto(e, 1, { local: 1, monto: "2000", medio: "transferencia" }, null)).toBe("Pagado con transferencia: no sale de la caja.");
    expect(efectoDelGasto(e, 1, { local: 1, monto: "2000", medio: "credito" }, null)).toBe("Pagado con crédito: no sale de la caja.");
  });

  it("de los dos locales no sale de ninguna caja, aunque sea en efectivo", () => {
    expect(efectoDelGasto(e, 1, { local: "ambos", monto: "2000", medio: "efectivo" }, null)).toBe(
      "Gasto conjunto: no sale de ninguna caja. Va a Finanzas → Los dos.",
    );
  });

  it("al corregir uno en efectivo, cuenta lo que ya había salido", () => {
    expect(efectoDelGasto(e, 1, { local: 1, monto: "10.000", medio: "efectivo" }, "g1")).toBe("Sale de la caja: quedan $50.000 en efectivo.");
    // El de luz era por transferencia: pasarlo a efectivo saca todo.
    expect(efectoDelGasto(e, 1, { local: 1, monto: "20.000", medio: "efectivo" }, "g2")).toBe("Sale de la caja: quedan $32.000 en efectivo.");
  });
});
