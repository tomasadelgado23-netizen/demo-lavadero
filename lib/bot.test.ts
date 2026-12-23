import { beforeEach, describe, expect, it } from "vitest";
import { cargarAuto } from "./acciones";
import { adelantarDias } from "./pruebas/adelantar";
import { darDeBaja, recibirDeCliente } from "./bot";
import { delLocal } from "./cambios";
import { chatDe } from "./consultas";
import { seguimientoDe } from "./seguimiento";
import { crearSemilla } from "./semilla";
import type { Estado } from "./tipos";
import { secarYListo } from "./pruebas/listo";

const HOY = Date.UTC(2026, 11, 8);
let e: Estado;
let id: string;

/** Cliente que lavó en el Local 2, pasaron 15 días y recibió el recordatorio por ese WhatsApp. Miércoles 23/12. */
beforeEach(() => {
  const r = cargarAuto(crearSemilla(HOY), {
    patente: "AB123CD", telefono: "3515551234", servicio: "tradicional", local: 2, nombre: "Rita Benítez",
  });
  if (!r.ok) throw new Error("no cargó");
  id = r.estado.lavados.at(-1)?.clienteId ?? "";
  const lavado = r.estado.lavados.at(-1);
  e = adelantarDias(secarYListo(r.estado, lavado?.id ?? ""), 15);
});

/** Le escribe al WhatsApp del Local 2, donde lavó. */
const escribe = (x: Estado, texto: string) => recibirDeCliente(x, 2, id, texto);
/** Los avisos de este cliente en el Local 2: la semilla trae otros (cera vencida). */
const deEl = (x: Estado) => delLocal(x, 2).avisos.filter((a) => a.clienteId === id);

describe("el cliente contesta el recordatorio (S14)", () => {
  it("su respuesta queda en el chat del Local 2 y nadie le contesta", () => {
    expect(chatDe(e, 2, id).at(-1)?.texto).toContain("Hace 15 días");
    const r = escribe(e, "Sábado a la mañana");
    expect(chatDe(r, 2, id).slice(-2).map((m) => m.de)).toEqual(["bot", "cliente"]);
    expect(chatDe(r, 2, id)).toHaveLength(chatDe(e, 2, id).length + 1);
    expect(deEl(r)).toEqual(deEl(e));
    // No hay reservas (S13): el seguimiento se corta cuando vuelve, no cuando contesta.
    expect(seguimientoDe(r, 2, id)).not.toBeNull();
  });

  it("«BAJA» le deja el aviso al Local 2; con «Dar de baja» deja de recibir promos", () => {
    const r = escribe(e, "BAJA");
    const [aviso] = deEl(r).filter((a) => a.tipo === "baja");
    expect(aviso).toMatchObject({ texto: "BAJA", resuelto: false });
    expect(r.clientes.find((c) => c.id === id)?.sinPromos).toBe(false);
    expect(darDeBaja(r, 2, aviso.id).clientes.find((c) => c.id === id)?.sinPromos).toBe(true);
  });
});
