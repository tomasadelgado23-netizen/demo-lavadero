import { describe, expect, it } from "vitest";
import { adelantarDias } from "./pruebas/adelantar";
import { delLocal } from "./cambios";
import { crearSemilla } from "./semilla";
import { paraRecontactar, perdidos, resultadoDelMes } from "./seguimiento";
import type { LocalId } from "./tipos";
import { HOY } from "./pruebas/seguimiento";

describe("los datos de ejemplo cuentan la historia", () => {
  it("arrancan con 4 para recontactar (2 por local), 2 perdidos y el resultado del mes", () => {
    const e = crearSemilla(HOY);
    expect([paraRecontactar(e, 1), paraRecontactar(e, 2)]).toEqual([2, 2]);
    expect(delLocal(e, 1).avisos.find((a) => a.clienteId === "c0")?.texto).toBe("Marta (" + e.clientes[0].autos[0] + ") no vuelve hace 35 días, venía cada 15. ¿Lo recontactás?");
    expect(perdidos(e, 1).map((s) => s.cliente.id)).toEqual(["c10"]);
    expect(perdidos(e, 2).map((s) => s.cliente.id)).toEqual(["c11"]);
    const [uno, dos] = [resultadoDelMes(e, 1), resultadoDelMes(e, 2)];
    expect(uno).toMatchObject({ recontactados: 5, volvieron: 2 });
    expect(dos).toMatchObject({ recontactados: 4, volvieron: 1 });
    expect(uno.facturado).toBeGreaterThan(0);
    expect(dos.facturado).toBeGreaterThan(0);
  });

  it("al pasar 15 días: premium antes que recordatorio, recordatorios a los que se atrasan y avisos a los recordados", () => {
    const e = adelantarDias(crearSemilla(HOY), 15);
    // Cada no habitual va a un solo local: se mira en los dos.
    const abiertos = (id: string) =>
      [1, 2].flatMap((l) => delLocal(e, l as LocalId).avisos).filter((a) => a.clienteId === id && !a.resuelto).map((a) => a.tipo);
    // Solo los de este salto: los de ejemplo ya traían uno del ciclo anterior.
    const recordados = (id: string) =>
      [1, 2].flatMap((l) => delLocal(e, l as LocalId).contactos).filter((c) => c.clienteId === id && c.tipo === "recordatorio" && c.hora > HOY).length;
    for (const id of ["c4", "c5", "c6"]) {
      expect(abiertos(id)).toEqual(["premium"]);
      expect(recordados(id)).toBe(0);
    }
    for (const id of ["c9", "c12", "c13", "c14"]) expect(recordados(id)).toBe(1);
    for (const id of ["c7", "c8"]) expect(abiertos(id)).toEqual(["recontactar"]);
  });
});
