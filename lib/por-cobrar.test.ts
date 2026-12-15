import { describe, expect, it } from "vitest";
import { cobrar, deshacerCobro } from "./acciones";
import { porCobrarDe, sinCobrar } from "./consultas";
import { a, diaSinContar } from "./pruebas/dia-armado";
import type { Estado } from "./tipos";

/** Tres más sin cobrar en el Local 1, cargados en desorden: el último en terminar, primero en la lista. */
function conVarios(): Estado {
  const e = diaSinContar();
  const base = e.lavados.find((l) => l.patente === "AE105AA")!;
  const otro = (patente: string, listo: number, importe: number) => ({ ...base, id: `l-${patente}`, patente, listo, importe, entro: listo - 40 * 60_000 });
  return {
    ...e,
    lavados: [otro("AK700AA", a(19, 10), 45000), ...e.lavados, otro("AK701AA", a(9, 50), 30000), otro("AK702AA", a(16, 30), 25000)],
  };
}

describe("«Por cobrar» (S5)", () => {
  it("del más viejo al más nuevo, por hora de listo, sin importar el orden de carga", () => {
    const lista = sinCobrar(conVarios(), 1);
    expect(lista.map((l) => l.patente)).toEqual(["AK701AA", "AE105AA", "AK702AA", "AK700AA"]);
  });

  it("cantidad y total pendiente en pesos, solo del local elegido y solo de hoy", () => {
    const e = conVarios();
    expect(porCobrarDe(e, 1)).toEqual({ autos: 4, total: 150000 });
    expect(porCobrarDe(e, 2)).toEqual({ autos: 0, total: 0 });
  });

  it("al cobrar, sale de la cuenta y del total; al deshacer, vuelve", () => {
    const e = conVarios();
    const cobrado = cobrar(e, "l-AK700AA", "transferencia");
    expect(porCobrarDe(cobrado, 1)).toEqual({ autos: 3, total: 105000 });
    expect(porCobrarDe(deshacerCobro(cobrado, "l-AK700AA"), 1)).toEqual({ autos: 4, total: 150000 });
  });
});
