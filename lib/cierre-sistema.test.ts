import { describe, expect, it } from "vitest";
import { cerrarDiaDelSistema } from "./acciones";
import { delLocal } from "./cambios";
import { DIA, inicioDelDia } from "./formato";
import { conCliente, de, vacio } from "./pruebas/seguimiento";

/**
 * El cierre de las 21 que corre el servidor (S5), sin WhatsApp conectado (S7):
 * hace lo del día pero no manda nada solo.
 */
describe("cierre de las 21 del sistema", () => {
  // Viene cada 15 y hace 25 que no viene: se pasó de su ritmo, con el seguimiento en automático.
  const atrasado = () => conCliente(vacio(), "juan", [25, 40, 55]);

  it("con el seguimiento en automático, el recordatorio no sale solo: espera en Notificaciones", () => {
    const e = atrasado();
    expect(delLocal(e, 1).seguimiento.automatico).toBe(true);
    const cerrado = cerrarDiaDelSistema(e, inicioDelDia(e.ahora), false);
    expect(de(cerrado, "juan").chat).toEqual([]);
    expect(delLocal(cerrado, 1).contactos).toEqual([]);
    expect(de(cerrado, "juan").abiertos.map((a) => a.tipo)).toEqual(["recordatorio"]);
  });

  it("con WhatsApp conectado, el recordatorio en automático sale solo (lo que hará Kapso)", () => {
    const e = atrasado();
    const cerrado = cerrarDiaDelSistema(e, inicioDelDia(e.ahora), true);
    expect(de(cerrado, "juan").chat).toHaveLength(1);
    expect(de(cerrado, "juan").abiertos).toEqual([]);
  });

  it("deja un solo resumen del dueño, a las 21, y un día ya cerrado (o uno anterior) no cambia nada", () => {
    const e = atrasado();
    const dia = inicioDelDia(e.ahora);
    const cerrado = cerrarDiaDelSistema(e, dia, false);
    expect(cerrado.chatDueno).toHaveLength(1);
    expect(cerrado.chatDueno[0].hora).toBe(dia + 21 * 60 * 60_000);
    expect(cerrado.ultimoCierre).toBe(dia);
    expect(cerrarDiaDelSistema(cerrado, dia, false)).toBe(cerrado);
    expect(cerrarDiaDelSistema(cerrado, dia - DIA, false)).toBe(cerrado);
    expect(cerrarDiaDelSistema(cerrado, dia + DIA, false).chatDueno).toHaveLength(2);
  });
});
