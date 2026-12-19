import { describe, expect, it } from "vitest";
import { cargarAuto } from "./acciones/carga";
import { cobrar } from "./acciones/cobro";
import { agregarCuenta, quitarCuenta } from "./acciones/cuentas";
import { marcarListo } from "./acciones/listo";
import { cierreDelDia } from "./consultas/caja";
import { cuentasDe, SIN_CUENTA } from "./cuentas";
import { finanzas } from "./finanzas";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado } from "./tipos";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);

/** Un auto listo en el Local 1, sin cobrar. */
function listo(e: Estado = nuevo()) {
  const r = cargarAuto(e, { patente: "AB123CD", telefono: "3515551234", servicio: "premium", local: 1, nombre: "Rita Benítez" });
  if (!r.ok) throw new Error("no cargó");
  const lavado = r.estado.lavados.at(-1) as Lavado;
  return { e: marcarListo(r.estado, lavado.id), lavado };
}

const deCuenta = (lista: { cuenta: string; monto: number }[], cuenta: string) => lista.find((c) => c.cuenta === cuenta)?.monto ?? 0;

describe("cuentas de transferencia (S7)", () => {
  it("sin cuentas cargadas, son Santander y Mercado Pago", () => {
    expect(cuentasDe(nuevo())).toEqual(["Santander", "Mercado Pago"]);
  });

  it("se agrega una cuenta, sin espacios de más", () => {
    const r = agregarCuenta(nuevo(), "  Galicia ");
    if (!r.ok) throw new Error("no agregó");
    expect(cuentasDe(r.estado)).toEqual(["Santander", "Mercado Pago", "Galicia"]);
  });

  it("sin nombre o repetida no se agrega y el estado no cambia", () => {
    const e = nuevo();
    expect(agregarCuenta(e, "   ")).toEqual({ ok: false, errores: { cuenta: "Escribí el nombre de la cuenta." } });
    expect(agregarCuenta(e, "santander")).toEqual({ ok: false, errores: { cuenta: "«Santander» ya está." } });
    expect(cuentasDe(e)).toEqual(["Santander", "Mercado Pago"]);
  });

  it("se quita una cuenta; lo ya cobrado en ella sigue a su nombre", () => {
    const { e, lavado } = listo();
    const cobrado = cobrar(e, lavado.id, "transferencia", "Mercado Pago");
    const sin = quitarCuenta(cobrado, "Mercado Pago");
    expect(cuentasDe(sin)).toEqual(["Santander"]);
    expect(deCuenta(cierreDelDia(sin).locales[0].porCuenta, "Mercado Pago") - deCuenta(cierreDelDia(e).locales[0].porCuenta, "Mercado Pago")).toBe(lavado.importe);
  });

  it("al cobrar por transferencia se guarda la cuenta, y Caja y Finanzas la desglosan", () => {
    const { e, lavado } = listo();
    const r = cobrar(e, lavado.id, "transferencia", "Santander");
    expect(r.lavados.find((l) => l.id === lavado.id)?.cobro).toEqual({ medio: "transferencia", hora: e.ahora, cuenta: "Santander" });
    const antes = cierreDelDia(e);
    const despues = cierreDelDia(r);
    expect(deCuenta(despues.locales[0].porCuenta, "Santander") - deCuenta(antes.locales[0].porCuenta, "Santander")).toBe(lavado.importe);
    expect(deCuenta(despues.porCuenta, "Santander") - deCuenta(antes.porCuenta, "Santander")).toBe(lavado.importe);
    expect(deCuenta(finanzas(r, 1, "hoy").porCuenta, "Santander") - deCuenta(finanzas(e, 1, "hoy").porCuenta, "Santander")).toBe(lavado.importe);
    expect(deCuenta(despues.locales[0].porCuenta, "Mercado Pago")).toBe(deCuenta(antes.locales[0].porCuenta, "Mercado Pago"));
  });

  it("las cuentas suman lo mismo que las transferencias, con «Sin cuenta» para las que no tienen", () => {
    const { e, lavado } = listo();
    const r = cobrar(e, lavado.id, "transferencia");
    expect(r.lavados.find((l) => l.id === lavado.id)?.cobro).toEqual({ medio: "transferencia", hora: e.ahora });
    const c = cierreDelDia(r).locales[0];
    expect(deCuenta(c.porCuenta, SIN_CUENTA) - deCuenta(cierreDelDia(e).locales[0].porCuenta, SIN_CUENTA)).toBe(lavado.importe);
    expect(SIN_CUENTA).toBe("Sin cuenta");
    expect(c.porCuenta.reduce((t, x) => t + x.monto, 0)).toBe(c.porMedio.transferencia);
    const f = finanzas(r, "ambos", "mes");
    expect(f.porCuenta.reduce((t, x) => t + x.monto, 0)).toBe(f.porMedio.find((m) => m.id === "transferencia")?.monto);
  });

  it("un negocio nuevo, sin cuentas cargadas (S5): la transferencia se cobra sin cuenta y queda «Sin cuenta»", () => {
    const { e, lavado } = listo({ ...nuevo(), cuentas: [] });
    expect(cuentasDe(e)).toEqual([]);
    const r = cobrar(e, lavado.id, "transferencia");
    expect(r.lavados.find((l) => l.id === lavado.id)?.cobro).toEqual({ medio: "transferencia", hora: e.ahora });
    expect(cobrar(e, lavado.id, "transferencia", "Santander")).toBe(e);
    expect(deCuenta(cierreDelDia(r).porCuenta, SIN_CUENTA) - deCuenta(cierreDelDia(e).porCuenta, SIN_CUENTA)).toBe(lavado.importe);
  });

  it("las cuentas cargadas se ven aunque estén en cero", () => {
    const e = { ...nuevo(), cuentas: ["Bancor"] };
    expect(cierreDelDia(e).locales[0].porCuenta.map((c) => c.cuenta)).toContain("Bancor");
    expect(deCuenta(cierreDelDia(e).locales[0].porCuenta, "Bancor")).toBe(0);
  });

  it("una cuenta que no existe no cobra", () => {
    const { e, lavado } = listo();
    expect(cobrar(e, lavado.id, "transferencia", "Banco Trucho")).toBe(e);
  });

  it("con otro medio, la cuenta no se guarda", () => {
    const { e, lavado } = listo();
    const r = cobrar(e, lavado.id, "efectivo", "Santander");
    expect(r.lavados.find((l) => l.id === lavado.id)?.cobro).toEqual({ medio: "efectivo", hora: e.ahora });
  });
});
