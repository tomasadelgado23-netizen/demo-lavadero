import { describe, expect, it } from "vitest";
import { explicacionDelRitmo } from "./whatsapp";

/** Clientes → Seguimiento (S7): la explicación dice lo que pasa hoy con el recordatorio. */
describe("la explicación del ritmo en Seguimiento", () => {
  it("sin WhatsApp conectado: a las 21 aparece en Avisos para mandarlo", () => {
    expect(explicacionDelRitmo(false)).toBe(
      "El ritmo es cada cuántos días viene cada uno. Al pasarse, a las 21 te aparece en Avisos un recordatorio sin descuento para mandárselo; si sigue sin venir, para recontactarlo.",
    );
  });

  it("con WhatsApp conectado: no dice que hay que mandarlo a mano", () => {
    expect(explicacionDelRitmo(true)).toBe(
      "El ritmo es cada cuántos días viene cada uno. Al pasarse, a las 21 le sale un recordatorio sin descuento; si sigue sin venir, te aparece en Avisos para recontactarlo.",
    );
  });
});
