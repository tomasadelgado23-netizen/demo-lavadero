import { describe, expect, it } from "vitest";
import { proyeccion } from "./proyeccion";
import { nuevo } from "./pruebas/acciones";
import type { Estado } from "./tipos";

/** Lo que el servidor le manda a cada rol (S3, D2): el encargado, solo su local. */
const base: Estado = { ...nuevo(), chatDueno: [{ id: "m1", de: "bot", texto: "Reporte", hora: 0 }] };

describe("proyeccion", () => {
  it("el dueño recibe todo, tal cual", () => {
    expect(proyeccion(base, "dueno")).toBe(base);
  });

  it("una clave de la demo que haya quedado guardada (`claves`) no le llega a nadie", () => {
    const conClaves = { ...base, claves: { dueno: "1234", 1: "1111", 2: "2222" } } as Estado;
    for (const rol of ["dueno", 1, 2] as const) {
      const p = proyeccion(conClaves, rol);
      expect("claves" in p).toBe(false);
      expect(JSON.stringify(p)).not.toContain('"claves"');
    }
    expect(proyeccion(conClaves, "dueno")).toEqual(base);
  });

  it("el semilla de prueba tiene de todo en los dos locales (si no, el resto no prueba nada)", () => {
    for (const l of [1, 2] as const) {
      expect(base.lavados.some((x) => x.local === l)).toBe(true);
      expect(base.gastos.some((x) => x.local === l)).toBe(true);
      expect(Object.keys(base.locales[l].chats).length).toBeGreaterThan(0);
      expect(base.locales[l].avisos.length + base.locales[l].contactos.length).toBeGreaterThan(0);
    }
  });

  it("el encargado de L1 no recibe nada del Local 2, ni el chat del dueño", () => {
    const p = proyeccion({ ...base, arqueos: [{ local: 1, contado: 1, nota: null, hora: 0 }, { local: 2, contado: 2, nota: null, hora: 0 }], gastos: [...base.gastos, { ...base.gastos[0], id: "g-ambos", local: "ambos" }] }, 1);
    expect(p.lavados.length).toBeGreaterThan(0);
    expect(p.lavados.every((l) => l.local === 1)).toBe(true);
    expect(p.gastos.every((g) => g.local === 1)).toBe(true);
    expect(p.arqueos).toEqual([{ local: 1, contado: 1, nota: null, hora: 0 }]);
    expect(p.chatDueno).toEqual([]);
    const otro = p.locales[2];
    expect(otro.chats).toEqual({});
    expect(otro.avisos).toEqual([]);
    expect(otro.contactos).toEqual([]);
    expect(otro.promos).toEqual([]);
    expect(otro.catalogo).toEqual({ servicios: [], extras: [] });
    // Nada del texto del otro local viaja.
    expect(JSON.stringify(otro)).not.toContain(base.locales[2].avisoListo);
  });

  it("el encargado recibe su local completo y los clientes compartidos, como hoy", () => {
    const p = proyeccion(base, 2);
    expect(p.locales[2]).toEqual(base.locales[2]);
    expect(p.clientes).toEqual(base.clientes);
    expect(p.lavados).toEqual(base.lavados.filter((l) => l.local === 2));
    expect(p.negocio).toBe(base.negocio);
    expect(p.cuentas).toEqual(base.cuentas);
  });
});
