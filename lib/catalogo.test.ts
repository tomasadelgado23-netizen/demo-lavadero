import { describe, expect, it } from "vitest";
import { cargarAuto, editarAdicional, editarServicio } from "./acciones";
import { EXTRAS_EN_ORDEN, precioCon } from "./negocio";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado } from "./tipos";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);
const DATOS = { patente: "AB123CD", telefono: "3515551234", servicio: "premium", local: 1 } as const;

function cargar(e: Estado, datos: Parameters<typeof cargarAuto>[1] = DATOS) {
  const r = cargarAuto(e, datos);
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, lavado: r.estado.lavados.at(-1) as Lavado };
}

function editado(e: Estado, ...args: Parameters<typeof editarServicio> extends [Estado, ...infer R] ? R : never) {
  const r = editarServicio(e, ...args);
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
}

describe("servicios como los arma el dueño (S19)", () => {
  it("cada servicio trae la descripción que dio el dueño", () => {
    const { servicios } = nuevo().catalogo;
    expect(servicios.premium.descripcion).toMatch(/cera/i);
    expect(servicios.superPremium.descripcion).toMatch(/cielo raso/i);
  });

  it("el precio nuevo vale para el próximo lavado; lo ya cargado no cambia", () => {
    const base = nuevo();
    const antes = base.lavados.map((l) => l.importe);
    const e = editado(base, "premium", { descripcion: "Con cera", precio: "$ 70.000" });
    expect(e.lavados.map((l) => l.importe)).toEqual(antes);
    expect(cargar(e).lavado.importe).toBe(70000);
    expect(e.catalogo.servicios.premium.descripcion).toBe("Con cera");
  });

  it("un precio que no es un monto no se guarda y dice por qué", () => {
    for (const precio of ["1500,50", "-1", "0", ""]) {
      const r = editarServicio(nuevo(), "premium", { descripcion: "x", precio });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errores.precio).toBeTruthy();
    }
  });

  it("Óptica y Detailing son adicionales con precio, y se suman al servicio", () => {
    const e = nuevo();
    expect(EXTRAS_EN_ORDEN).toEqual(expect.arrayContaining(["optica", "detailing"]));
    const { lavado } = cargar(e, { ...DATOS, extras: ["optica", "detailing"] });
    const { servicios, extras } = e.catalogo;
    expect(lavado.importe).toBe(servicios.premium.precio + extras.optica.precio + extras.detailing.precio);
  });

  it("el precio de un adicional también se edita, y el descuento va sobre el total", () => {
    const r = editarAdicional(nuevo(), "optica", "12.000");
    if (!r.ok) throw new Error("no guardó");
    const c = r.estado.catalogo;
    expect(c.extras.optica.precio).toBe(12000);
    expect(precioCon(c, "tradicional", ["optica"], 10)).toBe(Math.round((c.servicios.tradicional.precio + 12000) * 0.9));
  });
});
