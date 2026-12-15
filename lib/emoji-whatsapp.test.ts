import { describe, expect, it } from "vitest";
import { editarAvisoListo, mandarMensajeLibre, marcarListo, nombrarCliente } from "./acciones";
import { delLocal } from "./cambios";
import { chatDe } from "./consultas";
import { recortar } from "./formato";
import * as mensajes from "./mensajes";
import { DATOS, cargar, nuevo } from "./pruebas/acciones";
import { textos } from "./pruebas/seguimiento";
import { editarSeguimiento } from "./seguimiento";
import { enlaceParaElegir, enlaceWhatsApp } from "./telefono";
import type { Cliente } from "./tipos";

const RITA: Cliente = {
  id: "x", autos: ["AB123CD"], telefono: "3515551234", nombre: "Rita Benítez", habitual: false, sinPromos: false, descuento: null, promoEn: null, nota: null,
};
const TONO = "👍🏽";
const FAMILIA = "👨‍👩‍👧‍👦";
const LARGO = `{saludo} ${"Tu auto quedó impecable, gracias por elegirnos. ".repeat(9)}${TONO}${FAMILIA} 🚗✨`;

/** Lo que vuelve a leer WhatsApp del enlace. */
const textoDe = (enlace: string) => new URL(enlace).searchParams.get("text");

describe("emoji en el enlace de WhatsApp (S8)", () => {
  const listo = () => {
    const { e, lavado } = cargar(nuevo());
    return chatDe(marcarListo(e, lavado.id), 2, lavado.clienteId).at(-1)?.texto ?? "";
  };
  const casos: [string, () => string][] = [
    ["auto listo", listo],
    ["promo segundo auto", () => mensajes.promoSegundoAuto(RITA, 30, "Lavadero Sierras")],
    ["no vuelve (recordatorio)", () => mensajes.recordatorio(RITA, `{saludo} ${TONO} Hace {dias} días que no pasás por {negocio}.`, 40, "AB123CD", "Lavadero")],
    ["no vuelve (promo)", () => mensajes.promoRecontacto(RITA, `{saludo} Te extrañamos ${FAMILIA}`, 15, "Lavadero")],
    ["reserva confirmada", () => mensajes.reservaConfirmada(Date.UTC(2026, 11, 12), 600, 1, 15)],
    ["mensaje libre largo, con tono de piel y ZWJ", () => mensajes.libre(RITA, LARGO)],
  ];

  it.each(casos)("%s: el enlace se decodifica igual al original", (_, armar) => {
    const texto = armar();
    expect(texto).toMatch(/\p{Extended_Pictographic}/u);
    for (const enlace of [enlaceWhatsApp(RITA.telefono, texto) ?? "", enlaceParaElegir(texto)]) {
      expect(textoDe(enlace)).toBe(texto);
      expect(decodeURIComponent(enlace.split("text=")[1])).toBe(texto);
      // Codificado una sola vez: decodificar una vez ya da el original.
      expect(enlace.split("text=")[1]).toBe(encodeURIComponent(texto));
    }
  });

  it("el 🚗 va como sus 4 bytes de UTF-8, y no pasa por wa.me, que en su redirección lo cambia por �", () => {
    const enlace = enlaceWhatsApp(RITA.telefono, listo()) ?? "";
    expect(enlace).toContain("%F0%9F%9A%97");
    expect(enlace).not.toContain("%EF%BF%BD");
    expect(enlace.startsWith("https://api.whatsapp.com/send?phone=5493515551234&text=")).toBe(true);
    expect(enlaceParaElegir("🚗").startsWith("https://api.whatsapp.com/send?text=")).toBe(true);
  });
});

describe("recortar sin romper emoji (S8)", () => {
  it("nunca corta un par sustituto ni un emoji compuesto", () => {
    for (const emoji of ["🚗", TONO, FAMILIA]) {
      for (let max = 1; max <= 14; max++) {
        const corto = recortar(`abcde${emoji}xyz`, max);
        expect(corto.isWellFormed()).toBe(true);
        expect(`abcde${emoji}xyz`.startsWith(corto)).toBe(true);
        expect(corto.length).toBeLessThanOrEqual(max);
        // O entra el emoji entero, o no entra.
        if (corto.length > 5) expect(corto.startsWith(`abcde${emoji}`)).toBe(true);
      }
    }
    expect(recortar("hola", 10)).toBe("hola");
  });

  const justoEnElLimite = (largo: number, prefijo = "") => `${prefijo}${"a".repeat(largo - 1 - prefijo.length)}${TONO}`;

  it("el aviso de listo de 600 no deja medio emoji", () => {
    const r = editarAvisoListo(nuevo(), 2, justoEnElLimite(600, "{patente} "));
    if (!r.ok) throw new Error("no guardó");
    const aviso = delLocal(r.estado, 2).avisoListo;
    expect(aviso.isWellFormed()).toBe(true);
    expect(aviso.length).toBeLessThanOrEqual(600);
  });

  it("el mensaje libre de 500 no deja medio emoji", () => {
    const r = mandarMensajeLibre(nuevo(), 1, justoEnElLimite(500));
    if (!r.ok) throw new Error("no mandó");
    const id = delLocal(r.estado, 1).clienteActivo ?? "";
    const texto = chatDe(r.estado, 1, id).at(-1)?.texto ?? "";
    expect(texto.isWellFormed()).toBe(true);
    expect(() => enlaceParaElegir(texto)).not.toThrow();
  });

  it("los textos del seguimiento (500) no dejan medio emoji", () => {
    const datos = { ...textos(nuevo()), textoRecordatorio: justoEnElLimite(500), textoPromo: justoEnElLimite(500) };
    const r = editarSeguimiento(nuevo(), 1, datos);
    if (!r.ok) throw new Error("no guardó");
    const { textoRecordatorio, textoPromo } = delLocal(r.estado, 1).seguimiento;
    expect(textoRecordatorio.isWellFormed() && textoPromo.isWellFormed()).toBe(true);
  });

  it("el nombre del cliente (60) no deja medio emoji", () => {
    const { e, lavado } = cargar(nuevo(), DATOS);
    const nombrado = nombrarCliente(e, lavado.clienteId, justoEnElLimite(60));
    expect(nombrado.clientes.find((c) => c.id === lavado.clienteId)?.nombre?.isWellFormed()).toBe(true);
  });
});
