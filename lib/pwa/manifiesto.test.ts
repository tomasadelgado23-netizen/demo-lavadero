import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

const raiz = new URL("../../", import.meta.url);

/** Ancho y alto de un PNG, leídos de su cabecera (IHDR). */
function medidasPng(archivo: URL) {
  const png = readFileSync(archivo);
  expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
}

describe("manifiesto: la app se instala", () => {
  const m = manifest();

  it("se llama Lavadero, abre en / y a pantalla completa, en castellano", () => {
    expect(m.name).toBe("Lavadero");
    expect(m.short_name).toBe("Lavadero");
    expect(m.start_url).toBe("/");
    expect(m.display).toBe("standalone");
    expect(m.lang).toBe("es-AR");
  });

  it("usa el fondo oscuro de la app (--fondo de tema.css)", () => {
    const fondo = readFileSync(new URL("app/estilos/tema.css", raiz), "utf8").match(/--fondo:\s*(#[0-9a-f]{6})/i)?.[1];
    expect(fondo).toBeDefined();
    expect(m.background_color).toBe(fondo);
    expect(m.theme_color).toBe(fondo);
  });

  it("trae íconos de 192 y 512 y uno enmascarable, y cada archivo existe con esa medida", () => {
    const iconos = m.icons ?? [];
    expect(iconos.map((i) => `${i.sizes} ${i.purpose ?? "any"}`)).toEqual(["192x192 any", "512x512 any", "512x512 maskable"]);
    for (const icono of iconos) {
      expect(icono.type).toBe("image/png");
      expect(medidasPng(new URL(`public${icono.src}`, raiz))).toBe(icono.sizes);
    }
  });

  it("el ícono de Apple (pantalla de inicio del iPad/iPhone) es un PNG de 180", () => {
    expect(medidasPng(new URL("app/apple-icon.png", raiz))).toBe("180x180");
  });
});
