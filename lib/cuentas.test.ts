import { describe, expect, it } from "vitest";
import { cargarAuto, cargarGasto, cobrar, crearCuenta, marcarListo, renombrarCuenta } from "./acciones";
import { cierreDelDia } from "./consultas";
import { medios, nombreMedio } from "./negocio";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado } from "./tipos";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);

function conCuenta(nombre = "  Santander  ") {
  const r = crearCuenta(nuevo(), nombre);
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, id: r.estado.cuentas.at(-1)!.id };
}

/** Un auto listo en el Local 1, sin cobrar. */
function listo(e: Estado) {
  const r = cargarAuto(e, { patente: "AB123CD", telefono: "3515551234", servicio: "premium", local: 1 });
  if (!r.ok) throw new Error("no cargó");
  const lavado = r.estado.lavados.at(-1) as Lavado;
  return { e: marcarListo(r.estado, lavado.id, "ejemplo"), lavado };
}

describe("cuentas del dueño (S20)", () => {
  it("arranca con efectivo y las tres cuentas de ejemplo", () => {
    expect(medios(nuevo()).map((m) => nombreMedio(nuevo(), m))).toEqual(["Efectivo", "Banco Nación", "Bancor", "Mercado Pago"]);
  });

  it("una cuenta nueva aparece al final, con su nombre", () => {
    const { e, id } = conCuenta();
    expect(medios(e).at(-1)).toBe(id);
    expect(nombreMedio(e, id)).toBe("Santander");
  });

  it.each(["   ", "efectivo", "bancor", "BANCO NACIÓN"])("con el nombre %j no se crea y dice por qué", (nombre) => {
    const r = crearCuenta(nuevo(), nombre);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores.nombre).toBeTruthy();
  });

  it("se cobra con la cuenta nueva y la caja la muestra aparte; el efectivo no cambia", () => {
    const { e: base, id } = conCuenta();
    const { e, lavado } = listo(base);
    const cobrado = cobrar(e, lavado.id, id);
    const antes = cierreDelDia(e).locales[0];
    const despues = cierreDelDia(cobrado).locales[0];
    expect(despues.porMedio[id]).toBe(lavado.importe);
    expect(despues.enCaja).toBe(antes.enCaja);
  });

  it("un gasto pagado desde la cuenta nueva no sale del efectivo", () => {
    const { e, id } = conCuenta();
    const r = cargarGasto(e, { local: 1, concepto: "Luz", monto: "5000", medio: id, categoria: "servicios" });
    if (!r.ok) throw new Error("no cargó");
    expect(cierreDelDia(r.estado).locales[0].enCaja).toBe(cierreDelDia(e).locales[0].enCaja);
  });

  it("renombrar no mueve lo cobrado: sigue en la misma cuenta, con el nombre nuevo", () => {
    const { e: base, id } = conCuenta();
    const { e, lavado } = listo(base);
    const cobrado = cobrar(e, lavado.id, id);
    const r = renombrarCuenta(cobrado, id, "Santander Río");
    if (!r.ok) throw new Error("no renombró");
    expect(nombreMedio(r.estado, id)).toBe("Santander Río");
    expect(cierreDelDia(r.estado).locales[0].porMedio[id]).toBe(lavado.importe);
  });

  it("no se renombra con el nombre de otra cuenta", () => {
    const { e, id } = conCuenta();
    const r = renombrarCuenta(e, id, "Mercado Pago");
    expect(r.ok).toBe(false);
  });
});
