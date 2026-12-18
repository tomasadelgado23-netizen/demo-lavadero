import { describe, expect, it } from "vitest";
import { cargarAuto, editarAdicional, editarServicio } from "./acciones";
import { delLocal } from "./cambios";
import { adicionalDe, precioCon, servicioDe } from "./negocio";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado } from "./tipos";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);
const DATOS = { patente: "AB123CD", telefono: "3515551234", servicio: "premium", local: 1, nombre: "Rita Benítez" } as const;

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
    const { catalogo } = delLocal(nuevo(), 1);
    expect(servicioDe(catalogo, "premium")?.descripcion).toMatch(/cera/i);
    expect(servicioDe(catalogo, "superPremium")?.descripcion).toMatch(/cielo raso/i);
  });

  it("el precio nuevo vale para el próximo lavado; lo ya cargado no cambia", () => {
    const base = nuevo();
    const antes = base.lavados.map((l) => l.importe);
    const e = editado(base, 1, "premium", { nombre: "Premium", descripcion: "Con cera", precio: "$ 70.000" });
    expect(e.lavados.map((l) => l.importe)).toEqual(antes);
    expect(cargar(e).lavado.importe).toBe(70000);
    expect(servicioDe(delLocal(e, 1).catalogo, "premium")?.descripcion).toBe("Con cera");
  });

  it("un precio que no es un monto no se guarda y dice por qué", () => {
    for (const precio of ["1500,50", "-1", "0", ""]) {
      const r = editarServicio(nuevo(), 1, "premium", { nombre: "Premium", descripcion: "x", precio });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errores.precio).toBeTruthy();
    }
  });

  it("Óptica es un adicional con precio y se suma al servicio; Detailing es un servicio, no un adicional", () => {
    const e = nuevo();
    const c = delLocal(e, 1).catalogo;
    expect(c.extras.map((x) => x.id)).toContain("optica");
    expect(c.extras.map((x) => x.id)).not.toContain("detailing");
    expect(servicioDe(c, "detailing")?.nombre).toBe("Detailing");
    const { lavado } = cargar(e, { ...DATOS, extras: ["optica"] });
    expect(lavado.importe).toBe((servicioDe(c, "premium")?.precio ?? NaN) + (adicionalDe(c, "optica")?.precio ?? NaN));
  });

  it("el precio de un adicional también se edita, y el descuento va sobre el total", () => {
    const r = editarAdicional(nuevo(), 1, "optica", { nombre: "Óptica", precio: "12.000" });
    if (!r.ok) throw new Error("no guardó");
    const c = delLocal(r.estado, 1).catalogo;
    expect(adicionalDe(delLocal(r.estado, 2).catalogo, "optica")?.precio).toBe(25000);
    expect(adicionalDe(c, "optica")?.precio).toBe(12000);
    expect(precioCon(c, "tradicional", ["optica"], 10)).toBe(Math.round(((servicioDe(c, "tradicional")?.precio ?? NaN) + 12000) * 0.9));
  });
});
