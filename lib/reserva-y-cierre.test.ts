import { describe, expect, it } from "vitest";
import { adelantarDias, cargarAuto } from "./acciones";
import { resolverAviso } from "./bot";
import { delLocal } from "./cambios";
import { avisosAbiertos, chatDe } from "./consultas";
import { escribirleQueNoVino } from "./reservas";
import { seguimientoDe } from "./seguimiento";
import type { Estado } from "./tipos";
import { reservado, deJuan } from "./pruebas/reserva";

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
