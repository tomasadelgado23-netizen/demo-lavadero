// Tomás, 31/12: «que se pueda modificar el orden desde ajustes […] de los distintos tipos de servicios. Lo mismo con los adicionales».
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { FormularioCatalogo } from "@/components/FilaCatalogo";
import { ElegirAdicionales, ElegirServicio } from "@/components/ElegirTrabajo";
import { ListaCatalogo, NUEVO } from "@/components/ListaCatalogo";
import { moverAdicional, moverServicio, ofrecerServicio } from "./acciones";
import { probar, type Pedido } from "./comandos";
import { adicionalesOfrecidos } from "./negocio";
import { bien, motos, nuevo, ofrecidos, idDe } from "./pruebas/abm-servicios";
import { buscarNodo, usar } from "./pruebas/tocar";
import type { Estado } from "./tipos";

const extras = (e: Estado) => adicionalesOfrecidos(e.locales[1].catalogo).map((x) => x.nombre);
const nada = () => {};
const texto = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

describe("mover", () => {
  it("un servicio nuevo se carga último y se puede poner al lado de otro; el otro local no cambia", () => {
    const e = motos(nuevo());
    const r = bien(moverServicio(e, 2, idDe(e, 2, "Lavado de motos"), "tradicional"));
    expect(ofrecidos(r, 2)).toEqual(["Tradicional", "Lavado de motos", "Intermedio", "Premium", "Super premium", "Detailing"]);
    expect(r.locales[1]).toBe(e.locales[1]);
    expect(r.locales[2].catalogo.servicios).toHaveLength(6);
  });
  it("primero, hacia abajo y a donde ya estaba", () => {
    const e = nuevo();
    expect(ofrecidos(bien(moverServicio(e, 1, "premium", null)), 1)).toEqual(["Premium", "Tradicional", "Intermedio", "Super premium", "Detailing"]);
    expect(ofrecidos(bien(moverServicio(e, 1, "tradicional", "premium")), 1)).toEqual(["Intermedio", "Premium", "Tradicional", "Super premium", "Detailing"]);
    expect(bien(moverServicio(e, 1, "premium", "intermedio"))).toEqual(e);
  });
  it("los adicionales, igual", () => {
    expect(extras(nuevo())).toEqual(["Motor", "Chasis", "Óptica", "Recarga de matafuego"]);
    expect(extras(bien(moverAdicional(nuevo(), 1, "matafuego", "motor")))).toEqual(["Motor", "Recarga de matafuego", "Chasis", "Óptica"]);
  });
  it("lo que no está en el local, o ponerlo después de sí mismo, no cambia nada", () => {
    const e = nuevo();
    for (const [servicio, despuesDe] of [["nada", null], ["premium", "nada"], ["premium", "premium"]] as const) {
      expect(moverServicio(e, 1, servicio, despuesDe).ok).toBe(false);
    }
    expect(moverAdicional(e, 1, "premium", null).ok).toBe(false);
  });
  it("se ve en ese orden al cargar", () => {
    const { catalogo } = bien(moverAdicional(bien(moverServicio(nuevo(), 1, "premium", null)), 1, "optica", null)).locales[1];
    expect(texto(renderToStaticMarkup(createElement(ElegirServicio, { catalogo, servicio: null, onServicio: nada })))).toMatch(/^Servicio Premium .*Tradicional /);
    expect(texto(renderToStaticMarkup(createElement(ElegirAdicionales, { catalogo, extras: [], onExtras: nada })))).toMatch(/^Adicionales Óptica .*Motor /);
  });
});

describe("«Lugar en la lista», en Ajustes", () => {
  const lista = (e: Estado, abierto: string, tipo: "servicios" | "adicionales" = "servicios") => {
    const aplicar = vi.fn((pedidos: Pedido[]) => (pedidos.every((p) => probar(e, p).ok) ? null : {}));
    const { servicios, extras } = e.locales[1].catalogo;
    const props = { estado: e, local: 1 as const, aplicar, abierto, abrir: nada, ...(tipo === "servicios" ? { tipo, items: servicios } : { tipo, items: extras }) } as Parameters<typeof ListaCatalogo>[0];
    const arbol = usar(ListaCatalogo, props) as ReactNode;
    const form = buscarNodo(arbol, (n) => n.type === FormularioCatalogo).props as unknown as Parameters<typeof FormularioCatalogo>[0];
    return { aplicar, form, h: renderToStaticMarkup(arbol) };
  };
  const opciones = (h: string) => [...h.matchAll(/<option[^>]*>([^<]*)/g)].map((m) => m[1]);
  it("dice dónde está y ofrece los otros que se ven", () => {
    const e = bien(ofrecerServicio(nuevo(), 1, "intermedio", false));
    const { h } = lista(e, "premium");
    expect(texto(h)).toContain("Lugar en la lista");
    expect(opciones(h)).toEqual(["Primero", "Después de Tradicional", "Después de Super premium", "Después de Detailing"]);
    expect(h).toMatch(/<option value="tradicional" selected="">/);
    expect(lista(e, "tradicional").h).toMatch(/<option value="" selected="">Primero/);
  });
  it("no está en uno nuevo ni en uno que no se ofrece", () => {
    const e = bien(ofrecerServicio(nuevo(), 1, "intermedio", false));
    expect(lista(e, NUEVO).h).not.toContain("Lugar en la lista");
    expect(lista(e, "intermedio").h).not.toContain("Lugar en la lista");
  });
  const escrito = { nombre: "Premium", descripcion: "", precio: "58.000" };
  it("solo el lugar manda mover; con otro cambio, los dos; sin tocarlo, solo editar", () => {
    const { aplicar, form } = lista(nuevo(), "premium");
    const mover = { tipo: "moverServicio", datos: { local: 1, servicio: "premium", despuesDe: null } };
    form.guardar(escrito, { lugar: "" });
    form.guardar(escrito, { lugar: "", precio: "60.000" });
    form.guardar(escrito, { precio: "60.000" });
    const editar = { tipo: "editarServicio", datos: { local: 1, servicio: "premium", datos: { precio: "60.000" } } };
    expect(aplicar.mock.calls.map(([p]) => p)).toEqual([[mover], [editar, mover], [editar]]);
  });
  it("elegir «Primero» y guardar manda solo mover", () => {
    const { form } = lista(nuevo(), "premium");
    const guardar = vi.fn(() => null);
    usar(
      FormularioCatalogo,
      { ...form, guardar },
      (x) => (buscarNodo(x, (n) => n.type === "select").props.onChange as (ev: unknown) => void)({ target: { value: "" } }),
      (x) => (buscarNodo(x, (n) => n.type === "form").props.onSubmit as (ev: unknown) => void)({ preventDefault: nada, timeStamp: 9e8 }),
    );
    expect(guardar.mock.calls).toEqual([[expect.objectContaining({ nombre: "Premium" }), { lugar: "" }]]);
  });
  it("en los adicionales manda el suyo", () => {
    const { aplicar, form } = lista(nuevo(), "matafuego", "adicionales");
    form.guardar(escrito, { lugar: "motor" });
    expect(aplicar.mock.calls[0][0]).toEqual([{ tipo: "moverAdicional", datos: { local: 1, extra: "matafuego", despuesDe: "motor" } }]);
  });
});
