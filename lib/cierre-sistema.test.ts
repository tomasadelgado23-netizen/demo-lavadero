import { describe, expect, it } from "vitest";
import { cerrarDiaDelSistema } from "./acciones";
import { delLocal } from "./cambios";
import { aplicar, type Comando } from "./comandos";
import { DIA, MINUTO, inicioDelDia } from "./formato";
import { conCliente, de, vacio } from "./pruebas/seguimiento";
import { HOY, vacio as sinNadie } from "./pruebas/locales";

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

  it("el comando lleva si el WhatsApp manda (lo pone el servidor al armarlo) y se aplica con eso, no con el de ahora", () => {
    const e = atrasado();
    const dia = inicioDelDia(e.ahora);
    const cierre = (manda: boolean) => aplicar(e, { id: "cierre:x", tipo: "cerrarDia", datos: { dia, manda }, hora: dia + 21 * 60 * MINUTO + 5 * MINUTO, local: null } as Comando);
    expect(de(cierre(true), "juan").chat).toHaveLength(1);
    expect(de(cierre(false), "juan").chat).toEqual([]);
    expect(de(cierre(false), "juan").abiertos.map((a) => a.tipo)).toEqual(["recordatorio"]);
  });
});

describe("cierre de las 21 que corre tarde (R3-004)", () => {
  const a = (horas: number, minutos = 0) => HOY + (horas * 60 + minutos) * MINUTO;
  let n = 0;
  const correr = (e: Parameters<typeof aplicar>[0], tipo: string, datos: unknown, hora: number) =>
    aplicar(e, { id: `c${++n}`, tipo, datos, hora, local: null } as Comando);
  const auto = (patente: string, telefono: string) => ({ patente, telefono, servicio: "tradicional", local: 2, nombre: "Rita Benítez" });

  it("cierra a las 21 de ese día: lo cargado después de las 21 (antes de que corra) no se termina y el reloj no vuelve atrás", () => {
    const antes = correr(sinNadie(), "cargarAuto", auto("AB 123 CD", "3515550001"), a(17));
    const despues = correr(antes, "cargarAuto", auto("AC 456 DE", "3515550002"), a(21, 10));
    const cerrado = correr(despues, "cerrarDia", { dia: HOY, manda: false }, a(21, 30));
    const lavado = (patente: string) => cerrado.lavados.find((l) => l.patente === patente)!;
    expect(lavado("AB123CD").listo).toBe(a(17, 30));
    expect(lavado("AC456DE").listo).toBeNull();
    expect(lavado("AC456DE").entro).toBe(a(21, 10));
    expect(cerrado.chatDueno.at(-1)!.hora).toBe(a(21));
    expect(cerrado.ahora).toBe(a(21, 30));
    expect(cerrado.ultimoCierre).toBe(HOY);
  });

  it("un Listo después de las 21 (antes de que corra) queda a su hora", () => {
    const cargado = correr(sinNadie(), "cargarAuto", auto("AB 123 CD", "3515550001"), a(17));
    const id = cargado.lavados.at(-1)!.id;
    // Secar es obligatorio (reunión en Alvear): pasa a secado antes de Listo.
    const secando = correr(cargado, "pasarASecado", { lavadoId: id }, a(21, 5));
    const listo = correr(secando, "marcarListo", { lavadoId: id, avisar: false }, a(21, 10));
    const cerrado = correr(listo, "cerrarDia", { dia: HOY, manda: false }, a(21, 30));
    expect(cerrado.lavados.find((l) => l.id === id)!.listo).toBe(a(21, 10));
    expect(cerrado.ahora).toBe(a(21, 30));
  });
});
