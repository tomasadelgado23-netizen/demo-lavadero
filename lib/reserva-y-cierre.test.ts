import { describe, expect, it } from "vitest";
import { adelantarDias, cargarAuto, cerrarDia } from "./acciones";
import { recibirDeCliente, resolverAviso } from "./bot";
import { delLocal } from "./cambios";
import { avisosAbiertos, chatDe } from "./consultas";
import { DIA, MINUTO, inicioDelDia } from "./formato";
import { crearSemilla } from "./semilla";
import { escribirleQueNoVino } from "./reservas";
import { seguimientoDe } from "./seguimiento";
import type { Cliente, Estado, Lavado, LocalId } from "./tipos";

/** Martes 8/12/2026, 17:30. */
const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);

/** Sin clientes ni actividad: cada prueba arma los suyos. */
function vacio(): Estado {
  const s = nuevo();
  const limpio = (local: LocalId) => ({ ...s.locales[local], avisos: [], chats: {}, contactos: [], pendientes: {} });
  return { ...s, clientes: [], lavados: [], locales: { 1: limpio(1), 2: limpio(2) } };
}

/** Juan lava en el Local 2: vino hace `dias` días (uno por visita). */
function conJuan(e: Estado, dias: number[]): Estado {
  const cliente: Cliente = {
    id: "juan", autos: ["AB123CD"], telefono: "3515550001", nombre: "Juan Pérez", habitual: false,
    sinPromos: false, descuento: null, promoEn: null, nota: null,
  };
  const lavados: Lavado[] = dias.map((d, i) => {
    const entro = inicioDelDia(e.ahora) - d * DIA + 10 * 60 * MINUTO;
    return {
      id: `juan-${i}`, clienteId: "juan", patente: "AB123CD", local: 2, servicio: "tradicional", extras: [],
      importe: 30000, entro, listo: entro + 60 * MINUTO, cobro: null,
    };
  });
  return { ...e, clientes: [...e.clientes, cliente], lavados: [...e.lavados, ...lavados] };
}

/** Juan reserva por el WhatsApp del Local 2 para el sábado 12/12 a las 10. */
const reservado = (dias: number[] = [5]) => recibirDeCliente(conJuan(vacio(), dias), 2, "juan", "el sábado a la mañana");
const deJuan = (e: Estado, local: LocalId) => avisosAbiertos(e, local).filter((a) => a.clienteId === "juan");

describe("aviso «No vino a su reserva» (S31, sospecha de la reserva vencida)", () => {
  it("pasado el día reservado sin lavar en ese local, la reserva deja de estar pendiente y aparece el aviso solo en ese local", () => {
    const e = reservado();
    expect(deJuan(e, 2).map((a) => a.tipo)).toEqual(["reserva"]);
    const despues = adelantarDias(e, 5);
    expect(deJuan(despues, 2).map((a) => a.tipo)).toEqual(["noVino"]);
    expect(deJuan(despues, 2)[0].texto).toBe("Juan (AB123CD) había reservado para el sábado 12/12 a las 10:00 y no vino.");
    expect(avisosAbiertos(despues, 1)).toEqual([]);
  });

  it("antes de que termine el día reservado, la reserva sigue pendiente", () => {
    const e = adelantarDias(reservado(), 4);
    expect(deJuan(e, 2).map((a) => a.tipo)).toEqual(["reserva"]);
  });

  it("si vino ese día a ese local, la reserva se cierra sola y no hay aviso", () => {
    const sabado = adelantarDias(reservado(), 4);
    const r = cargarAuto(sabado, { patente: "AB123CD", telefono: "3515550001", servicio: "tradicional", local: 2 });
    if (!r.ok) throw new Error("no cargó");
    const despues = adelantarDias(r.estado, 1);
    expect(deJuan(despues, 2)).toEqual([]);
    expect(avisosAbiertos(despues, 1)).toEqual([]);
  });

  it("si ese día lavó en el otro local, para este local no vino", () => {
    const sabado = adelantarDias(reservado(), 4);
    const r = cargarAuto(sabado, { patente: "AB123CD", telefono: "3515550001", servicio: "tradicional", local: 1 });
    if (!r.ok) throw new Error("no cargó");
    expect(deJuan(adelantarDias(r.estado, 1), 2).map((a) => a.tipo)).toEqual(["noVino"]);
  });

  it("cerrarlo lo saca y no vuelve a aparecer al pasar más días", () => {
    const e = adelantarDias(reservado(), 5);
    const aviso = deJuan(e, 2)[0];
    const cerrado = resolverAviso(e, 2, aviso.id);
    expect(deJuan(cerrado, 2)).toEqual([]);
    expect(deJuan(adelantarDias(cerrado, 15), 2).filter((a) => a.tipo === "noVino")).toEqual([]);
  });

  it("no se repite si se vuelve a adelantar sin cerrarlo", () => {
    const e = adelantarDias(adelantarDias(reservado(), 5), 3);
    expect(delLocal(e, 2).avisos.filter((a) => a.tipo === "noVino")).toHaveLength(1);
  });

  it("«Escribirle» abre su conversación en ese local y cierra el aviso", () => {
    const e = adelantarDias(reservado(), 5);
    const aviso = deJuan(e, 2)[0];
    const escrito = escribirleQueNoVino(e, 2, aviso.id);
    expect(deJuan(escrito, 2)).toEqual([]);
    expect(delLocal(escrito, 2).clienteActivo).toBe("juan");
    expect(delLocal(escrito, 1).clienteActivo).toBeNull();
    expect(escribirleQueNoVino(escrito, 2, aviso.id)).toBe(escrito);
  });

  it("después de no venir vuelve al seguimiento, pero mientras el aviso está abierto no le llega también el recordatorio", () => {
    // Viene cada 15; a los 5 días de reservar van 17: se pasó de su ritmo.
    const e = adelantarDias(reservado([12, 27, 42]), 5);
    expect(seguimientoDe(e, 2, "juan")?.etapa).toBe("atrasado");
    const recordatorios = (x: Estado) => chatDe(x, 2, "juan").filter((m) => m.texto.includes("no pasás"));
    expect(recordatorios(e)).toHaveLength(0);
    expect(deJuan(e, 2).map((a) => a.tipo)).toEqual(["noVino"]);
    const cerrado = resolverAviso(e, 2, deJuan(e, 2)[0].id);
    expect(recordatorios(adelantarDias(cerrado, 1))).toHaveLength(1);
  });
});

describe("«Ir a las 21 hs»: listos a una hora razonable (S31, sospecha del «listo 17:46»)", () => {
  /** Carga el auto de Juan para que entre a `minutos` del día de hoy. */
  function entraA(minutos: number, servicio = "tradicional") {
    const base = { ...conJuan(vacio(), [5]), ahora: HOY + (minutos - 1) * MINUTO };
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
    const listo = listoDe(cerrarDia(e), lavado.id);
    expect(listo).toBeGreaterThanOrEqual(HOY + 18 * 60 * MINUTO);
    expect(listo).toBeLessThanOrEqual(HOY + (18 * 60 + 30) * MINUTO);
    expect(listo).toBeLessThanOrEqual(A_LAS_21);
  });

  it("uno que entró 20:50 queda listo después de entrar y no después de las 21", () => {
    const { e, lavado } = entraA(20 * 60 + 50, "superPremium");
    const listo = listoDe(cerrarDia(e), lavado.id);
    expect(listo).toBeGreaterThan(lavado.entro);
    expect(listo).toBeLessThanOrEqual(A_LAS_21);
  });

  it("el aviso al cliente sale a esa misma hora y el reloj queda en las 21", () => {
    const { e, lavado } = entraA(17 * 60 + 30);
    const cerrado = cerrarDia(e);
    expect(chatDe(cerrado, 2, "juan").at(-1)?.hora).toBe(listoDe(cerrado, lavado.id));
    expect(cerrado.ahora).toBe(A_LAS_21);
  });

  it("es siempre la misma hora para el mismo auto", () => {
    const { e, lavado } = entraA(17 * 60 + 30);
    expect(listoDe(cerrarDia(e), lavado.id)).toBe(listoDe(cerrarDia(e), lavado.id));
  });

  it("con los datos de ejemplo, ninguno queda listo a la hora del clic: cada uno, de 30 a 60 minutos después de entrar", () => {
    const e = nuevo();
    const adentro = e.lavados.filter((l) => l.listo === null);
    expect(adentro.length).toBeGreaterThan(1);
    const cerrado = cerrarDia(e);
    for (const l of adentro) {
      const listo = listoDe(cerrado, l.id);
      expect(listo - l.entro).toBeGreaterThanOrEqual(30 * MINUTO);
      expect(listo - l.entro).toBeLessThanOrEqual(60 * MINUTO);
      expect(listo).toBeLessThanOrEqual(A_LAS_21);
    }
    expect(new Set(adentro.map((l) => listoDe(cerrado, l.id))).size).toBeGreaterThan(1);
  });
});
