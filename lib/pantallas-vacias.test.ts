import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AjustesCuentas } from "@/components/AjustesCuentas";
import { PantallaAvisos } from "@/components/Avisos";
import { PantallaAjustes } from "@/components/PantallaAjustes";
import { PantallaCaja } from "@/components/PantallaCaja";
import { PantallaClientes } from "@/components/PantallaClientes";
import { PantallaDetailing } from "@/components/PantallaDetailing";
import { PantallaFinanzas } from "@/components/PantallaFinanzas";
import { PantallaMostrador } from "@/components/PantallaMostrador";
import { PanelPromos } from "@/components/PanelPromos";
import { PanelSeguimiento } from "@/components/PanelSeguimiento";
import { cuposDe } from "./etapas";
import { estadoInicial } from "./servidor/comandos";

/**
 * Un negocio recién creado en el servidor (S5): sin clientes, sin autos, sin
 * gastos ni cuentas. Cada pantalla se tiene que poder leer así, sin datos de
 * ejemplo y sin romperse.
 */
const ahora = Date.UTC(2026, 11, 10, 10, 30);
const vacio = { ...estadoInicial(), ahora };
const props = { estado: vacio, local: 1 as const, hacer: () => {}, verClientes: () => {}, verFicha: () => {}, cambiarClave: () => {}, limpiarNovedad: () => {}, rol: "dueno" as const };
const texto = (Pantalla: ComponentType<typeof props>) =>
  renderToStaticMarkup(createElement(Pantalla, props))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");

const PANTALLAS = { PantallaMostrador, PantallaDetailing, PantallaAvisos, PantallaClientes, PanelSeguimiento, PanelPromos, PantallaCaja, PantallaFinanzas, PantallaAjustes, AjustesCuentas } as Record<
  string,
  ComponentType<typeof props>
>;

describe("pantallas de un negocio nuevo", () => {
  it("arranca sin clientes, autos ni cuentas, con los servicios del dueño", () => {
    expect(vacio.clientes).toEqual([]);
    expect(vacio.lavados).toEqual([]);
    expect(vacio.cuentas).toEqual([]);
    expect(vacio.locales[1].catalogo.servicios.map((s) => s.id)).toContain("detailing");
  });

  it("cada local arranca con 5 lugares de lavado, 4 de secado y 1 de detailing", () => {
    for (const local of [1, 2] as const) expect(cuposDe(vacio, local)).toEqual({ lavando: 5, secado: 4, detailing: 1 });
  });

  it("Clientes dice que todavía no hay, en vez de una búsqueda sin resultados", () => {
    expect(texto(PANTALLAS.PantallaClientes)).toContain("Todavía no hay clientes en Local 1. Se suman solos con el primer auto que cargues.");
    expect(texto(PANTALLAS.PantallaClientes)).not.toContain("Nadie con");
  });

  it("Cuentas explica que sin cuentas la transferencia queda «Sin cuenta»", () => {
    expect(texto(PANTALLAS.AjustesCuentas)).toContain("Todavía no hay cuentas. Mientras tanto, la transferencia se cobra sin elegir cuenta y en Caja queda como «Sin cuenta».");
  });

  it("Cuentas se lee como un ABM: cada cuenta con Editar y Quitar, y «Agregar cuenta»", () => {
    const html = renderToStaticMarkup(createElement(AjustesCuentas, { estado: { ...vacio, cuentas: ["Santander", "Galicia"] }, hacer: () => {}, limpiarNovedad: () => {} }));
    for (const c of ["Santander", "Galicia"]) {
      expect(html).toContain(`aria-label="Editar ${c}"`);
      expect(html).toContain(`aria-label="Quitar ${c}"`);
    }
    expect(html.replace(/<[^>]+>/g, " ")).toContain("Agregar cuenta");
  });

  it.each(Object.keys(PANTALLAS))("%s se dibuja sin datos y sin nada de la demo", (nombre) => {
    const t = texto(PANTALLAS[nombre]);
    expect(t.trim().length).toBeGreaterThan(0);
    expect(t).not.toMatch(/demo|simulad|inventad/i);
    expect(t).not.toMatch(/NaN|undefined|null/);
  });
});
