import { describe, expect, it } from "vitest";
import { crearPromo } from "./acciones";
import { textoParaTodos } from "./acciones/promos";
import { textoPerdidosParaTodos } from "./seguimiento";
import { vacio } from "./pruebas/seguimiento";
import type { Estado } from "./tipos";

/**
 * Sin WhatsApp conectado (S7), lo que va a muchos clientes se manda desde el
 * teléfono, de una vez (por ejemplo, a una lista de difusión): el mismo texto
 * para todos, sin nombre ni la cuenta de lavados de cada uno.
 */
const bien = (r: { ok: true; estado: Estado } | { ok: false }) => {
  if (!r.ok) throw new Error("no se armó");
  return r.estado;
};

describe("el texto para mandar a todos", () => {
  it("una promo del local, con el saludo sin nombre y la baja", () => {
    const e = bien(crearPromo(vacio(), 1, { tipo: "segundoAuto", descuento: 20 }, "p1"));
    expect(textoParaTodos(e, 1, "p1")).toBe(
      "¡Hola! En Lavadero, si traés otro auto el mismo día, el segundo auto sale con 20% de descuento. 🚗🚗\n\nSi no querés recibir promos, respondé BAJA.",
    );
  });

  it("«cada N lavados» no dice cuántos le faltan a cada uno", () => {
    const e = bien(crearPromo(vacio(), 2, { tipo: "cadaN", cada: 5, descuento: 30 }, "p2"));
    expect(textoParaTodos(e, 2, "p2")).toBe("¡Hola! En Lavadero, cada 5 lavados, uno sale con 30% de descuento.\n\nSi no querés recibir promos, respondé BAJA.");
  });

  it("«Traé tu auto» con el horario del local, y una promo que no está no da texto", () => {
    expect(textoParaTodos(vacio(), 1, "traeTuAuto")).toBe(
      "¡Hola! ¿Cómo anda el auto? Te esperamos en Lavadero, Local 1, de 9 a 19. Vení cuando quieras, sin turno.\n\nSi no querés recibir promos, respondé BAJA.",
    );
    expect(textoParaTodos(vacio(), 1, "no-esta")).toBeNull();
  });

  it("la promo a los perdidos, con el texto del dueño y el descuento de recontacto", () => {
    expect(textoPerdidosParaTodos(vacio(), 1)).toBe(
      "¡Hola! Te extrañamos en Lavadero. Tu próximo lavado tiene 15% de descuento. Vení cuando quieras, sin turno.\n\nSi no querés recibir promos, respondé BAJA.",
    );
  });
});
