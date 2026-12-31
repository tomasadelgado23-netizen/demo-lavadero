// «Que diga cargar vehículo así podemos poner auto, camioneta o moto» (Tomás, 31/12).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Chapa } from "@/components/Chapa";
import { PantallaMostrador } from "@/components/PantallaMostrador";
import { intentar, type Comando } from "./comandos";
import { vacio } from "./pruebas/locales";

const texto = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

it("Inicio y la hoja dicen «Cargar vehículo»", () => {
  const h = texto(renderToStaticMarkup(createElement(PantallaMostrador, { estado: vacio(), hacer: () => {}, local: 1 })));
  expect(h).toContain("Cargar vehículo");
  expect(h).not.toContain("Cargar auto");
});

it.each([["123 abc", "123ABC", "123 ABC"], ["a 123 bcd", "A123BCD", "A 123 BCD"]])("una moto (%s) se carga y su chapa se lee", (escrita, patente, chapa) => {
  const e = vacio();
  const r = intentar(e, { id: "m1", tipo: "cargarAuto", datos: { patente: escrita, telefono: "3515550142", nombre: "Lucía", servicio: "tradicional", local: 1, salida: "18:00", colaManual: true }, hora: e.ahora, local: 1 } as Comando);
  expect(r.ok && r.estado.lavados.at(-1)?.patente).toBe(patente);
  expect(texto(renderToStaticMarkup(createElement(Chapa, { patente })))).toBe(chapa);
});
