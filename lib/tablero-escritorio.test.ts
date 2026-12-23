import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Carril } from "@/components/Carril";
import { CampoHoraSalida } from "@/components/DatosOpcionalesAuto";
import { PantallaDetailing } from "@/components/PantallaDetailing";
import { PantallaMostrador } from "@/components/PantallaMostrador";
import { estadoInicial } from "./servidor/comandos";

/**
 * Reunión en Alvear: «cuando hacés scroll para abajo, no te deja bajar bien».
 * En la computadora las columnas crecen con sus autos y baja la página entera:
 * ninguna caja de alto fijo con su propia barra. Sin DOM (vitest en node), se
 * prueba con las clases que arman el tablero.
 */
const clases = (html: string) => [...html.matchAll(/class="([^"]*)"/g)].map((m) => m[1].split(" "));
const ninguna = (html: string, clase: string) => clases(html).every((c) => !c.includes(clase));

const carril = renderToStaticMarkup(
  createElement(Carril, { id: "paso-lavando", titulo: "Lavando", cuenta: 8, vacio: "" } as ComponentProps<typeof Carril>, createElement("li", null, "auto")),
);

describe("tablero en la computadora: baja la página, no cada columna", () => {
  it("la columna no se desplaza sola ni tiene alto fijo", () => {
    for (const c of ["overflow-y-auto", "min-h-0", "flex-1"]) expect(ninguna(carril, c)).toBe(true);
  });

  it("el título de la columna queda arriba mientras se baja (solo en la computadora)", () => {
    const header = clases(carril).find((c) => c.includes("@container"))!;
    expect(header).toEqual(expect.arrayContaining(["lg:sticky", "lg:-top-7", "bajita:-top-5", "bg-lateral"]));
    expect(header).not.toContain("sticky");
  });

  it("Mostrador y Detailing no ocupan el alto de la pantalla: crecen con los autos", () => {
    const estado = estadoInicial();
    for (const P of [PantallaMostrador, PantallaDetailing]) {
      const html = renderToStaticMarkup(createElement(P, { estado, hacer: () => {}, local: 1 }));
      expect(ninguna(html, "lg:h-full")).toBe(true);
      expect(ninguna(html, "overflow-y-auto")).toBe(true);
    }
  });
});

// Hora de salida (S6, «franja simple»): la hora pasó abajo de Servicio y es obligatoria; la explicación larga se fue.
describe("«¿A qué hora lo retira?»", () => {
  it("dice que es obligatoria y, sin servicio, que falta elegirlo para sugerir la hora", () => {
    const html = renderToStaticMarkup(
      createElement(CampoHoraSalida, { sugerida: null, rapidas: [], salida: "", setSalida: () => {}, esperaEnLocal: false, setEsperaEnLocal: () => {} }),
    );
    expect(html).toContain("obligatorio");
    expect(html).toContain("Elegí un servicio para ver a qué hora puede estar.");
  });
});
