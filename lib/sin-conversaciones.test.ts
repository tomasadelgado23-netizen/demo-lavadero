import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { enlaceParaMandar } from "./consultas";
import { LOCALES } from "./negocio";
import { cargarYTerminar, nuevo } from "./pruebas/locales";
import { PREFIJO_EJEMPLO, enlaceChat } from "./telefono";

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

  it("nunca a un teléfono de ejemplo", () => {
    expect(enlaceChat(`${PREFIJO_EJEMPLO}001`)).toBeNull();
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

  it("con un teléfono de ejemplo o sin mensajes automáticos, no hay enlace", () => {
    const e = nuevo();
    const deEjemplo = e.clientes.find((c) => (e.locales[1].chats[c.id] ?? []).some((m) => m.de === "bot"));
    expect(deEjemplo).toBeDefined();
    expect(enlaceParaMandar(e, 1, deEjemplo?.id ?? "")).toBeNull();
    expect(enlaceParaMandar(e, 1, "nadie")).toBeNull();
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

describe("sin barras de desplazamiento a la vista (S22)", () => {
  it("existe la utilidad sin-barra y oculta la barra en todos los navegadores", () => {
    const css = readFileSync("app/estilos/utilidades.css", "utf8");
    const bloque = css.slice(css.indexOf("@utility sin-barra"));
    expect(bloque).toMatch(/scrollbar-width:\s*none/);
    expect(bloque).toMatch(/::-webkit-scrollbar\s*\{\s*display:\s*none/);
  });

  it("toda zona que se desplaza por dentro lleva sin-barra", () => {
    const desplazan = fuentes.flatMap(([n, f]) =>
      (f.match(/className=[^>]*overflow-(?:[xy]-)?(?:auto|scroll)[^>]*/g) ?? []).map((c) => [n, c] as const),
    );
    expect(desplazan.length).toBeGreaterThan(3);
    expect(desplazan.filter(([, c]) => !/\bsin-barra\b/.test(c)).map(([n]) => n)).toEqual([]);
  });
});
