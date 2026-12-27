import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AjustesHorario } from "@/components/AjustesHorario";
import { ElegirLocal } from "@/components/ElegirLocal";
import { PantallaCaja } from "@/components/PantallaCaja";
import { CabeceraMovil } from "@/components/BarrasMovil";
import { Lateral } from "@/components/Lateral";
import { nombreRol } from "./acceso";
import { chatDe } from "./consultas";
import { aplicar, intentar, type Comando } from "./comandos";
import { hojaDeCaja } from "./imprimir-caja";
import { nombreLocal } from "./negocio";
import { DATOS, cargar, nuevo } from "./pruebas/acciones";
import { resumenDeAhora } from "./pruebas/caja";
import { proyeccion } from "./proyeccion";
import { estadoInicial } from "./servidor/comandos";
import { formaValida } from "./servidor/forma";
import { SOLO_EL_DUENO, autorizar } from "./servidor/permisos";
import type { Estado, LocalId } from "./tipos";
import { secarYListo } from "./pruebas/listo";

/** «Local 1 es Sucursal Alvear» (reunión en Alvear): el dueño le pone nombre a cada local. */
const ALVEAR = "Sucursal Alvear";
let n = 0;
const nombrar = (local: LocalId, nombre: string): Comando => ({ id: `nl${++n}`, tipo: "nombrarLocal", datos: { local, nombre }, hora: 0, local });
const conNombre = (e: Estado = nuevo(), local: LocalId = 1, nombre = ALVEAR) => {
  const r = intentar(e, { ...nombrar(local, nombre), hora: e.ahora });
  if (!r.ok) throw new Error(r.motivo);
  return r.estado;
};
const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const pantalla = <P extends object>(P: ComponentType<P>, props: P) => texto(renderToStaticMarkup(createElement(P, props)));
const nada = () => {};

describe("nombre de cada local", () => {
  it("sin nombre guardado, se llama «Local N»: un negocio nuevo arranca así y no guarda ningún nombre", () => {
    const e = estadoInicial();
    expect(nombreLocal(e, 1)).toBe("Local 1");
    expect(nombreLocal(e, 2)).toBe("Local 2");
    expect(e.locales[1].nombre).toBeUndefined();
    expect(e.locales[2].nombre).toBeUndefined();
  });

  it("el dueño lo nombra: se guarda sin espacios de más y solo en ese local", () => {
    const e = conNombre(nuevo(), 1, "  Sucursal    Alvear ");
    expect(e.locales[1].nombre).toBe(ALVEAR);
    expect(nombreLocal(e, 1)).toBe(ALVEAR);
    expect(nombreLocal(e, 2)).toBe("Local 2");
  });

  it.each([
    ["vacío", "   ", "Escribí el nombre del local, por ejemplo: Sucursal Alvear."],
    ["de más de 40 letras", "x".repeat(41), "Usá un nombre más corto: hasta 40 letras."],
    ["igual al del otro local", " local 2 ", "Ese nombre ya lo tiene el otro local."],
  ])("un nombre %s no se guarda: dice por qué y el estado queda igual", (_caso, nombre, motivo) => {
    const e = nuevo();
    const c = nombrar(1, nombre);
    expect(intentar(e, c)).toEqual({ ok: false, motivo });
    expect(aplicar(e, c)).toBe(e);
  });

  it("no se repite con el nombre que le puso el dueño al otro local", () => {
    const e = conNombre();
    const c = nombrar(2, "sucursal alvear");
    expect(intentar(e, c)).toEqual({ ok: false, motivo: "Ese nombre ya lo tiene el otro local." });
    expect(aplicar(e, c)).toBe(e);
    expect(nombreLocal(conNombre(e, 2, "Sucursal Centro"), 2)).toBe("Sucursal Centro");
  });

  it("40 letras entran justo", () => {
    expect(nombreLocal(conNombre(nuevo(), 1, "x".repeat(40)), 1)).toBe("x".repeat(40));
  });

  it("solo lo cambia el dueño, y el servidor revisa la forma", () => {
    const e = nuevo();
    const c = nombrar(1, ALVEAR);
    expect(autorizar("dueno", e, c)).toBeNull();
    expect(autorizar(1, e, c)).toBe(SOLO_EL_DUENO);
    expect(autorizar(2, e, c)).toBe(SOLO_EL_DUENO);
    expect(formaValida("nombrarLocal", { local: 1, nombre: ALVEAR })).toBe(true);
    expect(formaValida("nombrarLocal", { local: 3, nombre: ALVEAR })).toBe(false);
    expect(formaValida("nombrarLocal", { local: 1, nombre: ALVEAR, otro: 1 })).toBe(false);
  });

  it("el encargado recibe el nombre de su local", () => {
    expect(nombreLocal(proyeccion(conNombre(), 1), 1)).toBe(ALVEAR);
  });
});

describe("el nombre se ve donde se nombra el local", () => {
  const e = conNombre();
  const props = { estado: e, local: 1 as const, hacer: nada };

  it("arriba del menú, en la computadora y en el celular; el dueño lo toca para cambiar de local", () => {
    const comun = { local: 1 as const, seccion: "mostrador" as const, irA: nada, cambiarLocal: nada, usuario: null, salir: nada, cambiarClave: nada };
    for (const rol of ["dueno", 1] as const) {
      const menu = renderToStaticMarkup(createElement(Lateral, { ...comun, estado: e, rol }));
      const movil = renderToStaticMarkup(createElement(CabeceraMovil, { ...comun, lugar: ALVEAR, rol }));
      for (const h of [menu, movil]) {
        expect(texto(h)).toContain(ALVEAR);
        expect(h.includes('title="Cambiar de local"')).toBe(rol === "dueno");
        expect(h.includes(">Ajustes<")).toBe(rol === "dueno");
        expect(texto(h)).toContain("Cambiar mi clave");
        expect(texto(h)).toContain("Salir");
      }
      expect(texto(menu)).toContain("Mi cuenta");
    }
    expect(pantalla(Lateral, { ...comun, usuario: "Tomás", estado: e, rol: 1 as const })).toContain("Tomás");
  });

  it("Caja: «Caja de Sucursal Alvear», y la hoja impresa", () => {
    expect(pantalla(PantallaCaja, { ...props, rol: 1 as const })).toContain(`Caja de ${ALVEAR}`);
    expect(hojaDeCaja(e, 1).local).toBe(ALVEAR);
  });

  it("al elegir local y en el rol del encargado", () => {
    const elegir = pantalla(ElegirLocal, { estado: e, elegir: nada, salir: nada });
    expect(elegir).toContain(ALVEAR);
    expect(elegir).toContain("Local 2");
    expect(nombreRol(1, e)).toBe(`Encargado de ${ALVEAR}`);
    expect(nombreRol(2, e)).toBe("Encargado del Local 2");
    expect(nombreRol("dueno", e)).toBe("Dueño");
  });

  it("Ajustes → Horario y lugares: «Nombre del local», con el nombre de hoy", () => {
    const html = renderToStaticMarkup(createElement(AjustesHorario, { estado: e, local: 1, aplicar: () => null }));
    expect(texto(html)).toContain("Nombre del local");
    expect(html).toContain(`value="${ALVEAR}"`);
  });

  it("el aviso de listo y el reporte de las 21 lo dicen", () => {
    const { e: x, lavado } = cargar(e, { ...DATOS, local: 1 });
    expect(chatDe(secarYListo(x, lavado.id), 1, lavado.clienteId).at(-1)?.texto).toContain(`por Lavadero, ${ALVEAR}.`);
    expect(resumenDeAhora(e)).toContain(`${ALVEAR}: `);
    expect(resumenDeAhora(e)).toContain("Local 2: ");
  });
});
