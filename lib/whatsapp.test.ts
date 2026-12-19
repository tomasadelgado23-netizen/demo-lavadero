import { describe, expect, it } from "vitest";
import { textosDelRecordatorio } from "./whatsapp";

/**
 * Clientes → Seguimiento (S7): la explicación de arriba y el estado de cada
 * atrasado dicen lo mismo, porque salen del mismo `manda`.
 */
describe("los textos del recordatorio en Seguimiento", () => {
  it("sin WhatsApp conectado: los dos dicen que a las 21 aparece en Notificaciones para mandarlo", () => {
    expect(textosDelRecordatorio(false)).toEqual({
      explicacion:
        "El ritmo es cada cuántos días viene cada uno. Al pasarse, a las 21 te aparece en Notificaciones un recordatorio sin descuento para mandárselo; si sigue sin venir, para recontactarlo.",
      pendiente: "A las 21 te aparece en Notificaciones para mandarle el recordatorio",
    });
  });

  it("con WhatsApp conectado: ninguno dice que hay que mandarlo a mano", () => {
    const t = textosDelRecordatorio(true);
    expect(t).toEqual({
      explicacion:
        "El ritmo es cada cuántos días viene cada uno. Al pasarse, a las 21 le sale un recordatorio sin descuento; si sigue sin venir, te aparece en Notificaciones para recontactarlo.",
      pendiente: "El recordatorio sale con el cierre de las 21",
    });
    expect(t.explicacion).not.toContain("para mandárselo");
  });
});
