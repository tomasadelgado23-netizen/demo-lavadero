// Tiempo promedio de lavado de cada servicio, editable en Ajustes → Servicios.
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FormularioCatalogo } from "@/components/FilaCatalogo";
import { ListaCatalogo, NUEVO } from "@/components/ListaCatalogo";
import { cargarAuto, crearServicio, editarServicio } from "./acciones";
import { terminarTodos } from "./acciones/cierre";
import { intentar, type Comando, type Pedido, type TipoComando } from "./comandos";
import { listoDe, puedeEstar } from "./estimacion";
import { MINUTO, inicioDelDia } from "./formato";
import { minutosDeLavado, servicioDe } from "./negocio";
import { bien } from "./pruebas/abm-servicios";
import { vacio } from "./pruebas/locales";
import { buscarNodo, nodos, usar } from "./pruebas/tocar";
import { formaValida } from "./servidor/forma";
import { DE_OTRO_LOCAL, autorizar } from "./servidor/permisos";
import type { Estado, LocalId } from "./tipos";

/** A las 10:00, sin nadie adentro y con el secado de siempre (15). */
const base = (): Estado => {
  const e = vacio();
  return { ...e, ahora: inicioDelDia(e.ahora) + 10 * 60 * MINUTO };
};
const ERROR = "Poné cuántos minutos tarda el lavado, de 1 a 480.";
/** Sin los 15 de margen de la hora sugerida (qa-3112, S2). */
const tarda = (e: Estado, servicio: string, local: LocalId = 1) => (puedeEstar(e, local, servicio) - e.ahora) / MINUTO - 15;
const servicio = (e: Estado, id: string, local: LocalId = 1) => servicioDe(e.locales[local].catalogo, id);
const comando = (tipo: TipoComando, datos: object, hora: number, id = "c1") => JSON.parse(JSON.stringify({ id, tipo, datos, hora, local: 1 })) as Comando;
const editar = (e: Estado, datos: object, id = "premium") => {
  const c = comando("editarServicio", { local: 1, servicio: id, datos }, e.ahora);
  expect(formaValida(c.tipo, c.datos)).toBe(true);
  return intentar(e, c);
};
const MOTOS = { nombre: "Motos", descripcion: "", precio: "18.000" };

describe("cuánto tarda cada servicio", () => {
  it.each([["tradicional", 30], ["intermedio", 40], ["premium", 50], ["superPremium", 60]] as const)("sin dato, %s tarda lo de siempre: %i", (id, minutos) => {
    const e = base();
    expect(servicio(e, id)).not.toHaveProperty("minutos");
    expect(minutosDeLavado(e.locales[1].catalogo, id)).toBe(minutos);
    expect(tarda(e, id)).toBe(minutos + 15);
  });

  it("el tiempo guardado mueve «Puede estar», el listo estimado y el cierre, solo en ese local (como el precio)", () => {
    const antes = base();
    const e = bien(editarServicio(antes, 1, "premium", { minutos: " 90 " }));
    expect(servicio(e, "premium")).toEqual({ ...servicio(antes, "premium"), minutos: 90 });
    expect(tarda(e, "premium")).toBe(105);
    expect(tarda(e, "tradicional")).toBe(45);
    expect(e.locales[2]).toEqual(antes.locales[2]);
    const cargado = cargarAuto(e, { patente: "AB123CD", telefono: "3515551234", nombre: "Rita", servicio: "premium", local: 1 });
    if (!cargado.ok) throw new Error();
    const auto = cargado.estado.lavados[0];
    expect(listoDe(cargado.estado, auto)).toBe(e.ahora + 105 * MINUTO);
    const alas21 = { ...cargado.estado, ahora: inicioDelDia(e.ahora) + 21 * 60 * MINUTO };
    expect(terminarTodos(alas21, false).lavados[0].listo).toBe(e.ahora + 90 * MINUTO);
  });

  it("uno creado por el dueño lleva el suyo; vacío o sin dato, 45", () => {
    const e = base();
    const creado = (minutos?: string) => bien(crearServicio(e, 1, { ...MOTOS, minutos }, "motos"));
    expect(tarda(creado("20"), "motos")).toBe(35);
    for (const x of [creado(), creado("")]) {
      expect(servicio(x, "motos")).toEqual({ id: "motos", nombre: "Motos", descripcion: "", precio: 18000, activo: true });
      expect(tarda(x, "motos")).toBe(60);
    }
    const vaciado = editar(creado("20"), { minutos: "" }, "motos");
    if (!vaciado.ok) throw new Error(vaciado.motivo);
    expect(servicio(vaciado.estado, "motos")).not.toHaveProperty("minutos");
    expect(tarda(vaciado.estado, "motos")).toBe(60);
  });

  it.each([["1", 1], ["480", 480]])("vale %s", (texto, minutos) => {
    expect(servicio(bien(editarServicio(base(), 1, "premium", { minutos: texto })), "premium")?.minutos).toBe(minutos);
  });

  it.each(["0", "481", "-5", "1.5", "abc", " "])("con «%s» no guarda nada y dice el rango", (minutos) => {
    const e = base();
    const copia = structuredClone(e);
    expect(editarServicio(e, 1, "premium", { minutos, precio: "1.000" })).toEqual({ ok: false, errores: { minutos: ERROR } });
    expect(editar(e, { minutos })).toEqual({ ok: false, motivo: ERROR });
    if (minutos.trim() !== "") expect(crearServicio(e, 1, { ...MOTOS, minutos })).toEqual({ ok: false, errores: { minutos: ERROR } });
    expect(e).toEqual(copia);
  });

  it("los errores salen juntos", () => {
    const r = editarServicio(base(), 1, "premium", { nombre: "", precio: "0", minutos: "0" });
    expect(r.ok ? {} : Object.keys(r.errores).sort()).toEqual(["minutos", "nombre", "precio"]);
  });

  it("detailing no lleva: queda fuera de la estimación", () => {
    const e = base();
    expect(editar(e, { minutos: "60" }, "detailing").ok).toBe(false);
    expect(editar(e, { precio: "200.000" }, "detailing").ok).toBe(true);
  });
});

describe("comandos de antes y de otros equipos", () => {
  it("un cambio con la forma de antes (completo o parcial) no borra el tiempo guardado", () => {
    const e = bien(editarServicio(base(), 1, "premium", { minutos: "90" }));
    for (const datos of [{ nombre: "Premium", descripcion: "x", precio: "60.000" }, { precio: "60.000" }]) {
      const r = editar(e, datos);
      expect(r.ok && servicio(r.estado, "premium")).toMatchObject({ precio: 60000, minutos: 90 });
    }
  });

  it("sin tiempo guardado, uno de antes se reaplica igual: no aparece el dato", () => {
    const e = base();
    const r = editar(e, { nombre: "Premium", descripcion: "x", precio: "60.000" });
    expect(r.ok && servicio(r.estado, "premium")).toEqual({ id: "premium", nombre: "Premium", descripcion: "x", precio: 60000, activo: true });
    const alta = comando("crearServicio", { local: 1, datos: MOTOS }, e.ahora, "motos");
    expect(formaValida(alta.tipo, alta.datos)).toBe(true);
    const creado = intentar(e, alta);
    expect(creado.ok && servicio(creado.estado, "motos")).not.toHaveProperty("minutos");
  });

  it("la forma: texto y opcional; el dueño y el encargado de ese local", () => {
    const e = base();
    const de = (minutos: unknown) => ({ local: 1, servicio: "premium", datos: { minutos } });
    expect(formaValida("editarServicio", de("60"))).toBe(true);
    expect(formaValida("editarServicio", de(60))).toBe(false);
    expect(formaValida("crearServicio", { local: 1, datos: { ...MOTOS, minutos: "20" } })).toBe(true);
    expect(formaValida("editarAdicional", { local: 1, extra: "motor", datos: { minutos: "20" } })).toBe(false);
    const c = comando("editarServicio", de("60"), e.ahora);
    expect(autorizar("dueno", e, c)).toBeNull();
    expect(autorizar(1, e, c)).toBeNull();
    expect(autorizar(2, e, c)).toBe(DE_OTRO_LOCAL);
  });
});

describe("Ajustes → Servicios: «Minutos de lavado»", () => {
  beforeEach(() => vi.stubGlobal("document", { getElementById: () => null }));
  afterEach(() => vi.unstubAllGlobals());
  let reloj = 0;
  const nada = () => {};
  const manda = vi.fn<(p: Pedido[], t: string) => null>(() => null);
  type Form = Parameters<typeof FormularioCatalogo>[0];
  const formulario = (e: Estado, abierto: string, tipo: "servicios" | "adicionales" = "servicios") => {
    const { servicios, extras } = e.locales[1].catalogo;
    const x = usar(ListaCatalogo as (p: object) => ReactNode, { estado: e, local: 1, aplicar: manda, abierto, abrir: nada, tipo, items: tipo === "servicios" ? servicios : extras });
    return buscarNodo(x, (n) => n.type === FormularioCatalogo).props as unknown as Form;
  };
  const campo = (f: Form) => nodos(usar(FormularioCatalogo, f)).find((n) => n.props.id === `${f.prefijo}-minutos`);
  const escribir = (id: string, valor: string) => (x: ReactNode) => (buscarNodo(x, (n) => n.props.id === id).props.alCambiar as (v: string) => void)(valor);
  const enviar = (x: ReactNode) => (buscarNodo(x, (n) => n.type === "form").props.onSubmit as (ev: unknown) => void)({ preventDefault: nada, timeStamp: (reloj += 60_000) });

  it("muestra lo que tarda hoy, o lo guardado", () => {
    const e = base();
    expect(campo(formulario(e, "premium"))?.props).toMatchObject({ rotulo: "Minutos de lavado", valor: "50" });
    expect(campo(formulario(bien(editarServicio(e, 1, "premium", { minutos: "90" })), "premium"))?.props.valor).toBe("90");
    expect(campo(formulario(e, NUEVO))?.props.valor).toBe("45");
  });

  it("no está en Detailing ni en los adicionales", () => {
    const e = base();
    expect(campo(formulario(e, "detailing"))).toBeUndefined();
    expect(campo(formulario(e, "motor", "adicionales"))).toBeUndefined();
    expect(campo(formulario(e, NUEVO, "adicionales"))).toBeUndefined();
  });

  it("manda solo lo tocado; al crear, el tiempo va con el resto", () => {
    const e = base();
    const f = formulario(e, "premium");
    usar(FormularioCatalogo, f, escribir(`${f.prefijo}-minutos`, "70"), enviar);
    expect(manda.mock.calls.at(-1)?.[0]).toEqual([{ tipo: "editarServicio", datos: { local: 1, servicio: "premium", datos: { minutos: "70" } } }]);
    const alta = formulario(e, NUEVO);
    usar(FormularioCatalogo, alta, escribir(`${alta.prefijo}-nombre`, "Motos"), escribir(`${alta.prefijo}-precio`, "18.000"), escribir(`${alta.prefijo}-minutos`, "20"), enviar);
    expect(manda.mock.calls.at(-1)?.[0]).toEqual([{ tipo: "crearServicio", datos: { local: 1, datos: { ...MOTOS, minutos: "20" } } }]);
  });

  it("el error se ve en su campo", () => {
    const f = formulario(base(), "premium");
    const x = usar(FormularioCatalogo, { ...f, guardar: () => ({ minutos: ERROR }) }, escribir(`${f.prefijo}-minutos`, "0"), enviar);
    expect(buscarNodo(x, (n) => n.props.id === `${f.prefijo}-minutos`).props).toMatchObject({ valor: "0", error: ERROR });
  });
});

it("cada local usa sus minutos: los del 1 no mueven la estimación ni el cierre del 2", () => {
  const e = bien(editarServicio(base(), 1, "premium", { minutos: "90" }));
  const r = cargarAuto(e, { patente: "AB123CD", telefono: "3515551234", nombre: "Rita", servicio: "premium", local: 2 });
  if (!r.ok) throw new Error("no cargó");
  expect(tarda(e, "premium", 2)).toBe(65);
  expect(listoDe(r.estado, r.estado.lavados[0])).toBe(e.ahora + 65 * MINUTO);
  const alas21 = { ...r.estado, ahora: inicioDelDia(e.ahora) + 21 * 60 * MINUTO };
  expect(terminarTodos(alas21, false).lavados[0].listo).toBe(e.ahora + 50 * MINUTO);
});

it("los minutos se ven en la lista sin abrir el servicio, con lo guardado; el detailing y los adicionales, sin minutos", () => {
  const e = bien(editarServicio(base(), 1, "premium", { minutos: "90" }));
  const { catalogo } = e.locales[1];
  const lista = (tipo: "servicios" | "adicionales") =>
    renderToStaticMarkup(createElement(ListaCatalogo, { estado: e, local: 1, aplicar: () => null, abierto: null, abrir: () => {}, ...(tipo === "servicios" ? { tipo, items: catalogo.servicios } : { tipo, items: catalogo.extras }) }));
  const fila = (nombre: string) => lista("servicios").split("<li>").find((x) => x.includes(nombre)) ?? "";
  expect(fila(">Premium")).toContain("90 min");
  expect(fila(">Tradicional")).toContain("30 min");
  expect(fila(">Detailing")).not.toContain(" min<");
  expect(lista("adicionales")).not.toContain(" min<");
});
