import { describe, expect, it } from "vitest";
import { cargarAuto, cargarGasto, cobrar } from "./acciones";
import { cierreDelDia, sinCobrar } from "./consultas";
import { MEDIOS, nombreMedio } from "./negocio";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado, MedioId } from "./tipos";
import { secarYListo } from "./pruebas/listo";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);

/** Un auto listo en el Local 1, sin cobrar. */
function listo(e: Estado = nuevo()) {
  const r = cargarAuto(e, { patente: "AB123CD", telefono: "3515551234", servicio: "premium", local: 1, nombre: "Rita Benítez" });
  if (!r.ok) throw new Error("no cargó");
  const lavado = r.estado.lavados.at(-1) as Lavado;
  return { e: secarYListo(r.estado, lavado.id), lavado };
}

describe("medios de pago fijos (S34)", () => {
  it("son efectivo, transferencia, crédito y débito, en ese orden", () => {
    expect(MEDIOS.map(nombreMedio)).toEqual(["Efectivo", "Transferencia", "Crédito", "Débito"]);
    expect(cierreDelDia(nuevo()).medios.map((m) => m.nombre)).toEqual(["Efectivo", "Transferencia", "Crédito", "Débito"]);
  });

  it("cobrar con crédito lo muestra aparte en la caja; el efectivo no cambia", () => {
    const { e, lavado } = listo();
    const antes = cierreDelDia(e).locales[0];
    const despues = cierreDelDia(cobrar(e, lavado.id, "credito")).locales[0];
    expect(despues.porMedio.credito - antes.porMedio.credito).toBe(lavado.importe);
    expect(despues.enCaja).toBe(antes.enCaja);
  });

  it("un gasto por transferencia no sale del efectivo en caja", () => {
    const e = nuevo();
    const r = cargarGasto(e, { local: 1, concepto: "Luz", monto: "5000", medio: "transferencia", categoria: "servicios" });
    if (!r.ok) throw new Error("no cargó");
    expect(cierreDelDia(r.estado).locales[0].enCaja).toBe(cierreDelDia(e).locales[0].enCaja);
    expect(cierreDelDia(r.estado).locales[0].gastos - cierreDelDia(e).locales[0].gastos).toBe(5000);
  });

  it("un medio que no existe no cobra: el auto sigue por cobrar", () => {
    const { e, lavado } = listo();
    const r = cobrar(e, lavado.id, "bancor" as MedioId);
    expect(r).toBe(e);
    expect(r.lavados).toBe(e.lavados);
    expect(sinCobrar(r).some((l) => l.id === lavado.id)).toBe(true);
  });

  it("la semilla ya no trae cuentas", () => {
    expect("cuentas" in nuevo()).toBe(false);
  });
});
