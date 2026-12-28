import { describe, expect, it } from "vitest";
import { enlaceParaElegir, enlaceWhatsApp, normalizarTelefono } from "./telefono";

describe("normalizarTelefono", () => {
  it.each([
    ["3541 55-5001", "3541555001"],
    ["03541 15 555001", "3541555001"],
    ["+54 9 351 555-1234", "3515551234"],
    ["0351 15 555 1234", "3515551234"],
    ["54 11 5555 1234", "1155551234"],
  ])("%s → %s", (entrada, esperado) => {
    expect(normalizarTelefono(entrada)).toBe(esperado);
  });

  it.each(["", "555", "hola", "35415550012345"])("rechaza %j", (entrada) => {
    expect(normalizarTelefono(entrada)).toBeNull();
  });
});

describe("enlaceWhatsApp", () => {
  it("arma el enlace con código de país y el texto escapado", () => {
    expect(enlaceWhatsApp("3515551234", "Listo & limpio")).toBe(
      "https://api.whatsapp.com/send?phone=5493515551234&text=Listo%20%26%20limpio",
    );
  });

  it("también a un 3541-555, que es una característica real (QA total, S8)", () => {
    expect(enlaceWhatsApp("3541555001", "Hola")).toBe("https://api.whatsapp.com/send?phone=5493541555001&text=Hola");
  });
});

describe("enlace para elegir a quién (S28)", () => {
  it("abre WhatsApp con el texto y sin número", () => {
    expect(enlaceParaElegir("Caja: $1.000 & listo")).toBe("https://api.whatsapp.com/send?text=Caja%3A%20%241.000%20%26%20listo");
  });
});
