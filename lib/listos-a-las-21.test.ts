import { describe, expect, it } from "vitest";
import { cargarAuto, cerrarDia } from "./acciones";
import { chatDe } from "./consultas";
import { MINUTO } from "./formato";
import type { Estado, Lavado } from "./tipos";
import { HOY, conCliente, nuevo, vacio } from "./pruebas/locales";

describe("«Ir a las 21 hs»: listos a una hora razonable (S31, sospecha del «listo 17:46»)", () => {
  /** Carga el auto de Juan para que entre a `minutos` del día de hoy. */
  function entraA(minutos: number, servicio = "tradicional") {
    const base = { ...conCliente(vacio(), "juan", { 2: [5] }), ahora: HOY + minutos * MINUTO };
    const r = cargarAuto(base, { patente: "AB123CD", telefono: "3515550001", servicio, local: 2 });
    if (!r.ok) throw new Error("no cargó");
    const lavado = r.estado.lavados.at(-1) as Lavado;
    expect(lavado.entro).toBe(HOY + minutos * MINUTO);
    return { e: r.estado, lavado };
  }
  const listoDe = (e: Estado, id: string) => e.lavados.find((l) => l.id === id)?.listo ?? 0;
  const A_LAS_21 = HOY + 21 * 60 * MINUTO;

  it.each(["tradicional", "intermedio", "premium", "superPremium"])("uno que entró 17:30 (%s) queda listo entre 18:00 y 18:30", (servicio) => {
    const { e, lavado } = entraA(17 * 60 + 30, servicio);
    const listo = listoDe(cerrarDia(e, true), lavado.id);
    expect(listo).toBeGreaterThanOrEqual(HOY + 18 * 60 * MINUTO);
    expect(listo).toBeLessThanOrEqual(HOY + (18 * 60 + 30) * MINUTO);
    expect(listo).toBeLessThanOrEqual(A_LAS_21);
  });

  it("uno que entró 20:50 queda listo después de entrar y no después de las 21", () => {
    const { e, lavado } = entraA(20 * 60 + 50, "superPremium");
    const listo = listoDe(cerrarDia(e, true), lavado.id);
    expect(listo).toBeGreaterThan(lavado.entro);
    expect(listo).toBeLessThanOrEqual(A_LAS_21);
  });

  it("el aviso al cliente sale a esa misma hora y el reloj queda en las 21", () => {
    const { e, lavado } = entraA(17 * 60 + 30);
    const cerrado = cerrarDia(e, true);
    expect(chatDe(cerrado, 2, "juan").at(-1)?.hora).toBe(listoDe(cerrado, lavado.id));
    expect(cerrado.ahora).toBe(A_LAS_21);
  });

  it("es siempre la misma hora para el mismo auto", () => {
    const { e, lavado } = entraA(17 * 60 + 30);
    expect(listoDe(cerrarDia(e, true), lavado.id)).toBe(listoDe(cerrarDia(e, true), lavado.id));
  });

  it("con los datos de ejemplo, ninguno queda listo a la hora del clic: cada uno, de 30 a 60 minutos después de entrar", () => {
    const e = nuevo();
    // Sin el detailing: se queda días y el cierre no lo termina (reunión 16/12, S3).
    const adentro = e.lavados.filter((l) => l.listo === null && !l.detailing);
    expect(adentro.length).toBeGreaterThan(1);
    const cerrado = cerrarDia(e, true);
    for (const l of adentro) {
      const listo = listoDe(cerrado, l.id);
      expect(listo - l.entro).toBeGreaterThanOrEqual(30 * MINUTO);
      expect(listo - l.entro).toBeLessThanOrEqual(60 * MINUTO);
      expect(listo).toBeLessThanOrEqual(A_LAS_21);
    }
    expect(new Set(adentro.map((l) => listoDe(cerrado, l.id))).size).toBeGreaterThan(1);
  });
});
