import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { enlaceParaMandar } from "./consultas";
import { LOCALES } from "./negocio";
import { cargarYTerminar, nuevo } from "./pruebas/locales";
import { enlaceChat } from "./telefono";

/** S22: sin Conversaciones. Lo que sale por WhatsApp se abre en el WhatsApp propio, sin pasar por un chat en pantalla. */
const fuentes = readdirSync("components").map((f) => [f, readFileSync(`components/${f}`, "utf8")] as const);
const decodificar = (enlace: string) => {
  const url = new URL(enlace);
  return { telefono: url.searchParams.get("phone"), texto: url.searchParams.get("text") };
};

describe("enlaceChat: «Escribirle» abre el chat de ese cliente en WhatsApp (S22)", () => {
  it("abre el chat del número, sin texto", () => {
    expect(enlaceChat("3515551234")).toBe("https://api.whatsapp.com/send?phone=5493515551234");
  });
});

describe("enlaceParaMandar: lo último que salió solo, para mandarlo desde el WhatsApp propio (S22)", () => {
  it("después de «Listo», es el aviso de listo para ese cliente, igual letra por letra", () => {
    const { e, lavado } = cargarYTerminar(nuevo(), 2, { patente: "AB123CD", telefono: "3515551234" });
    const enlace = enlaceParaMandar(e, 2, lavado.clienteId) ?? "";
    const aviso = e.locales[2].chats[lavado.clienteId].at(-1);
    expect(aviso?.de).toBe("bot");
    expect(decodificar(enlace)).toEqual({ telefono: "5493515551234", texto: aviso?.texto });
  });

  it("sin mensajes automáticos, no hay enlace", () => {
    expect(enlaceParaMandar(nuevo(), 1, "nadie")).toBeNull();
  });
});

describe("la pantalla no tiene conversaciones (S22)", () => {
  it("no quedan las pantallas del chat", () => {
    for (const f of ["Conversaciones", "ListaConversaciones", "Chat", "Compositor", "ContestarEncargado"]) {
      expect(existsSync(`components/${f}.tsx`)).toBe(false);
    }
  });

  it("ningún componente ofrece «Conversaciones», «Ver conversación», «Ver chat» ni respuestas simuladas", () => {
    const prohibido = /Conversaciones|Ver conversación|Ver chat|Respuesta simulada|Contestar<|desde la conversación/;
    expect(fuentes.filter(([, f]) => prohibido.test(f)).map(([n]) => n)).toEqual([]);
  });

  it("el estado no guarda qué conversación se ve", () => {
    const e = nuevo();
    for (const local of LOCALES) expect(Object.keys(e.locales[local])).not.toContain("clienteActivo");
  });
});

describe("barras de desplazamiento (S22, corregido 2026-12-30)", () => {
  it("existe la utilidad sin-barra y oculta la barra en todos los navegadores", () => {
    const css = readFileSync("app/estilos/utilidades.css", "utf8");
    const bloque = css.slice(css.indexOf("@utility sin-barra"));
    expect(bloque).toMatch(/scrollbar-width:\s*none/);
    expect(bloque).toMatch(/::-webkit-scrollbar\s*\{\s*display:\s*none/);
  });

  it("con mouse, la de las hojas se ve: en la notebook del local nadie encontraba «Hora de retiro»", () => {
    const css = readFileSync("app/estilos/utilidades.css", "utf8");
    const bloque = css.slice(css.indexOf("@utility barra-con-mouse"));
    const conDedo = bloque.indexOf("@media not (any-pointer: fine)");
    // Con las propiedades estándar, Chrome y Edge ignoran `::-webkit-scrollbar` y Windows la puede esconder.
    expect(bloque.slice(0, bloque.indexOf("@supports not")).replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/scrollbar-(width|color)/);
    expect(bloque.slice(0, conDedo)).toMatch(/::-webkit-scrollbar\s*\{\s*display:\s*block;\s*width:\s*44px/);
    expect(bloque.slice(conDedo)).toMatch(/::-webkit-scrollbar\s*\{\s*display:\s*none/);
    for (const [n, f] of fuentes) if (/overflow-y-auto/.test(f) && !n.includes("Lateral")) expect([n, /barra-con-mouse/.test(f)]).toEqual([n, true]);
  });

  it("toda zona que se desplaza por dentro dice cómo va su barra", () => {
    const desplazan = fuentes.flatMap(([n, f]) =>
      (f.match(/className=[^>]*overflow-(?:[xy]-)?(?:auto|scroll)[^>]*/g) ?? []).map((c) => [n, c] as const),
    );
    expect(desplazan.length).toBeGreaterThan(3);
    expect(desplazan.filter(([, c]) => !/\b(?:sin-barra|barra-con-mouse)\b/.test(c)).map(([n]) => n)).toEqual([]);
  });
});
