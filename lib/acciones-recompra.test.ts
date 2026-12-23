import { describe, expect, it } from "vitest";
import { cerrarDia } from "./acciones";
import { adelantarDias } from "./pruebas/adelantar";
import { chatDe, resumenDelDia } from "./consultas";
import { HOY, nuevo, cargar, recontactado } from "./pruebas/acciones";
import { secarYListo } from "./pruebas/listo";

describe("reporte (criterio 6)", () => {
  it("suma lo que se cargó en la reunión, recién cuando está listo", () => {
    const { e, lavado } = cargar(nuevo());
    const antes = resumenDelDia(e).locales[1];
    const despues = resumenDelDia(secarYListo(e, lavado.id)).locales[1];
    expect(despues.total - antes.total).toBe(30000);
    expect(despues.autos - antes.autos).toBe(1);
  });

  it("cuadra con los lavados y compara contra el mismo día de la semana anterior", () => {
    const e = cerrarDia(nuevo(), true);
    const r = resumenDelDia(e);
    const suma = (desde: number) =>
      e.lavados
        .filter((l) => l.listo !== null && l.listo >= desde && l.listo < desde + 86_400_000)
        .reduce((t, l) => t + l.importe, 0);
    expect(r.total).toBe(suma(HOY));
    expect(r.totalAntes).toBe(suma(HOY - 7 * 86_400_000));
    expect(r.totalAntes).toBeGreaterThan(0);
    expect(r.autos).toBe(25);
  });

  it("a las 21 le llega al dueño una sola vez y no quedan autos adentro", () => {
    const e = cerrarDia(nuevo(), true);
    expect(e.ahora).toBe(HOY + 21 * 3_600_000);
    expect(e.chatDueno).toHaveLength(1);
    expect(e.chatDueno[0].texto).toContain("Local 1");
    expect(e.chatDueno[0].texto).toContain("Local 2");
    // El detailing se queda días: el cierre no lo termina (reunión 16/12, S3).
    expect(e.lavados.every((l) => l.listo !== null || l.detailing)).toBe(true);
    expect(cerrarDia(e, true)).toBe(e);
  });
});

describe("recompra (criterio 4)", () => {
  it("a los 15 días le escribe al que no volvió, sin descuento, y no a los que siguen viniendo", () => {
    const { e, lavado } = cargar(nuevo());
    const futuro = adelantarDias(secarYListo(e, lavado.id), 15);
    const texto = chatDe(futuro, 2, lavado.clienteId).at(-1)?.texto ?? "";
    expect(texto).toContain("Hace 15 días que no pasás por Lavadero");
    expect(texto).not.toContain("%");
    const habitual = futuro.clientes.find((c) => c.habitual);
    const textos = [...chatDe(futuro, 1, habitual?.id ?? ""), ...chatDe(futuro, 2, habitual?.id ?? "")].map((m) => m.texto);
    expect(textos.some((t) => t.includes("no pasás"))).toBe(false);
  });

  it("el recordatorio dice cómo darse de baja, como la promo", () => {
    const { e, lavado } = cargar(nuevo());
    const futuro = adelantarDias(secarYListo(e, lavado.id), 15);
    expect(chatDe(futuro, 2, lavado.clienteId).at(-1)?.texto).toContain("Si no querés recibir promos, respondé BAJA.");
  });

  it("el día nuevo también tiene autos y semana anterior para comparar", () => {
    const r = resumenDelDia(adelantarDias(nuevo(), 15));
    expect(r.total).toBeGreaterThan(0);
    expect(r.totalAntes).toBeGreaterThan(0);
  });

  it("no repite el recordatorio si se vuelve a adelantar", () => {
    const { e, lavado } = cargar(nuevo());
    const uno = adelantarDias(secarYListo(e, lavado.id), 15);
    const dos = adelantarDias(uno, 10);
    expect(chatDe(dos, 2, lavado.clienteId)).toHaveLength(chatDe(uno, 2, lavado.clienteId).length);
  });

  it("el descuento prometido se aplica una vez, en el próximo lavado", () => {
    const vuelve = cargar(recontactado());
    expect(vuelve.lavado.importe).toBe(25500);
    const otra = cargar(secarYListo(vuelve.e, vuelve.lavado.id));
    expect(otra.lavado.importe).toBe(30000);
  });
});
