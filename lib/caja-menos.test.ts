// «Menos es más», S9: Caja.
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ContarCaja } from "@/components/ContarCaja";
import { CobradoPorMedio, EfectivoEnCaja } from "@/components/CabeceraCaja";
import { FilaGasto } from "@/components/FilaGasto";
import { FilaCobro, FilaPendiente } from "@/components/FilasCaja";
import { MenuDeFila, moverEnMenu } from "@/components/MenuDeFila";
import { MovimientosDeHoy } from "@/components/MovimientosDeHoy";
import { PantallaCaja } from "@/components/PantallaCaja";
import { arquear, cerrarDia } from "./acciones";
import { movimientosDeHoy, sinCobrar } from "./consultas";
import { DIA } from "./formato";
import { diaArmado, diaSinContar } from "./pruebas/dia-armado";
import { vacio } from "./pruebas/locales";
import { buscarNodo, hayBoton, nodos, tocar, usar, type Nodo } from "./pruebas/tocar";
import type { Estado, Rol } from "./tipos";

afterEach(() => vi.unstubAllGlobals());
const nada = () => {};
const html = <P extends object>(C: ComponentType<P>, props: P) => renderToStaticMarkup(createElement(C, props));
const texto = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const sinNada = (): Estado => ({ ...vacio(), gastos: [] });

describe("el efectivo en caja y cómo está el conteo", () => {
  const ver = (e: Estado, local: 1 | 2 = 1) => html(EfectivoEnCaja, { estado: e, local, contar: nada, verCobrado: nada });
  it("antes de las 21 y sin contar: la cifra y «Contar la caja», sin avisos", () => {
    const t = texto(ver(diaSinContar()));
    expect(t).toContain("Efectivo en caja $52.000 Contar la caja Cobrado $150.000 Gastos $28.000");
    expect(t).not.toContain("Facturado");
  });
  it("cuando hay que actuar lo dice al lado, con palabras y color", () => {
    const tarde = ver(cerrarDia(diaSinContar(), true));
    expect(texto(tarde)).toContain("$52.000 Falta contar");
    expect(tarde).toContain("text-ambar-texto");
    expect(texto(ver(diaArmado()))).toContain("Faltan $2.000");
    expect(texto(ver(diaArmado(), 2))).toContain("Sobran $500");
    expect(ver(diaArmado())).toContain("text-error");
  });
  it("si coincide lo dice sin color", () => {
    const r = arquear(diaSinContar(), { local: 1, contado: "52000", nota: "" });
    if (!r.ok) throw new Error("no contó");
    const h = ver(r.estado);
    expect(texto(h)).toContain("Coincide Ver conteo");
    expect(h).not.toMatch(/text-(error|listo|ambar)/);
  });
  it("sin efectivo en el día no hay nada que contar", () => {
    expect(texto(ver(sinNada()))).not.toContain("Contar");
  });
});

describe("contar la caja", () => {
  type X = Parameters<typeof nodos>[0];
  const escribir = (id: string, v: string) => (x: X) => (buscarNodo(x, (n) => n.props.id === id).props.onChange as (ev: unknown) => void)({ target: { value: v } });
  const guardar = (x: X) => (buscarNodo(x, (n) => n.type === "form").props.onSubmit as (ev: unknown) => void)({ preventDefault: nada });
  it("guarda con `arquear` y cierra la hoja; si no coincide, no guarda sin la nota", () => {
    vi.stubGlobal("document", { getElementById: () => null });
    const hacer = vi.fn();
    const cerrar = vi.fn();
    const props = { estado: diaSinContar(), local: 1 as const, hacer, alTerminar: cerrar };
    usar(ContarCaja, props, escribir("campo-contado", "50.000"), guardar);
    expect([hacer.mock.calls.length, cerrar.mock.calls.length]).toEqual([0, 0]);
    usar(ContarCaja, props, escribir("campo-contado", "50.000"), escribir("campo-nota", "faltó cambio"), guardar);
    expect(hacer.mock.calls[0][0]).toEqual({ tipo: "arquear", datos: { local: 1, contado: "50.000", nota: "faltó cambio", esperado: 52000 } });
    expect(cerrar).toHaveBeenCalledTimes(1);
  });
  it("ya contada, muestra el conteo y deja volver a contar", () => {
    const props = { estado: diaArmado(), local: 1 as const, hacer: nada, alTerminar: nada };
    expect(texto(html(ContarCaja, props))).toContain("faltó cambio");
    expect(nodos(usar(ContarCaja, props, (x) => tocar(x, "Volver a contar"))).some((n) => n.type === "form")).toBe(true);
  });
});

describe("falta cobrar", () => {
  const base = { abierta: false, alAbrir: nada, alCerrar: nada, alCobrar: nada, cuentas: [], trabajo: "Tradicional" };
  it("el día solo si quedó de otro día, en ámbar", () => {
    const e = diaSinContar();
    const lavado = { ...sinCobrar(e, 1)[0], modelo: "Corolla" };
    const hoy = html(FilaPendiente, { ...base, lavado, ahora: e.ahora });
    expect(texto(hoy)).toContain("Corolla");
    expect(texto(hoy)).not.toContain("Desde");
    const vieja = html(FilaPendiente, { ...base, lavado, ahora: e.ahora + DIA });
    expect(vieja).toMatch(/text-ambar-texto[^>]*>Desde el martes 8\/12</);
  });
});

describe("movimientos", () => {
  const lista = (e: Estado, rol: Rol = "dueno") => ({ estado: e, local: 1 as const, rol, hacer: vi.fn(), editar: vi.fn() });
  it("Todos, Cobros y Gastos, sin contadores", () => {
    const props = lista(diaSinContar());
    const filas = (x: Parameters<typeof nodos>[0]) => [FilaCobro, FilaGasto].map((F) => nodos(x).filter((n) => n.type === F).length);
    expect(filas(usar(MovimientosDeHoy, props))).toEqual([4, 3]);
    expect(filas(usar(MovimientosDeHoy, props, (x) => tocar(x, "Cobros")))).toEqual([4, 0]);
    expect(filas(usar(MovimientosDeHoy, props, (x) => tocar(x, "Gastos")))).toEqual([0, 3]);
    expect(hayBoton(usar(MovimientosDeHoy, props), "Efectivo")).toBe(false);
  });
  it("sin gastos no hay nada que filtrar; sin nada, una sola oración y ningún título", () => {
    expect(hayBoton(usar(MovimientosDeHoy, lista({ ...diaSinContar(), gastos: [] })), "Todos")).toBe(false);
    expect(texto(html(MovimientosDeHoy, lista(sinNada()))).trim()).toBe("Todavía no hay movimientos hoy.");
  });
  it("la transferencia dice su cuenta y el gasto de los dos locales se distingue", () => {
    const t = texto(html(MovimientosDeHoy, lista(diaSinContar())));
    expect(t).toMatch(/Transferencia/);
    expect(t).toMatch(/Contador [^$]*de los dos locales/);
  });
  const menu = (F: ComponentType<never>, props: object) => {
    const fila = (F as unknown as (p: object) => Parameters<typeof nodos>[0])(props);
    const accion = buscarNodo(fila, (n) => "accion" in n.props).props.accion as Nodo;
    return accion.type === MenuDeFila ? accion : undefined;
  };
  it("el encargado no tiene opciones en el gasto conjunto; el dueño, sí", () => {
    for (const [rol, esta] of [[1, false], ["dueno", true]] as const) {
      const h = html(MovimientosDeHoy, lista(diaSinContar(), rol));
      expect(h.includes("Opciones de Contador")).toBe(esta);
      expect(h).toContain("Opciones de Shampoo");
    }
  });
  it("⋯ de un cobro deshace; de un gasto, edita o anula después de confirmar", () => {
    const [cobro] = movimientosDeHoy(diaSinContar(), 1);
    const gasto = movimientosDeHoy(diaSinContar(), 1).find((m) => m.tipo === "gasto");
    const [deshacer, editar, anular] = [vi.fn(), vi.fn(), vi.fn()];
    const del = menu(FilaCobro as never, { mov: cobro, trabajo: "", deshacer });
    const g = menu(FilaGasto as never, { mov: gasto, corregible: true, editar, anular });
    if (!del || !g) throw new Error("sin menú");
    const abrir = (x: Parameters<typeof nodos>[0]) =>
      (buscarNodo(x, (n) => n.props["aria-haspopup"] === "menu").props.onClick as (ev: unknown) => void)({ currentTarget: { getBoundingClientRect: () => ({ bottom: 0 }) } });
    vi.stubGlobal("window", { innerHeight: 800 });
    const props = (n: Nodo) => n.props as unknown as Parameters<typeof MenuDeFila>[0];
    usar(MenuDeFila, props(del), abrir, (x) => tocar(x, "Deshacer"));
    expect(deshacer).toHaveBeenCalledTimes(1);
    usar(MenuDeFila, props(g), abrir, (x) => tocar(x, "Editar"));
    expect(editar).toHaveBeenCalledTimes(1);
    const pregunta = usar(MenuDeFila, props(g), abrir, (x) => tocar(x, "Anular"));
    expect(anular).not.toHaveBeenCalled();
    // «No anular» queda donde estaba «Anular»: el doble toque no anula.
    expect(nodos(pregunta).filter((n) => n.props.role === "menuitem").map((n) => n.props.children)).toEqual(["Sí, anular", "No anular"]);
    expect(hayBoton(usar(MenuDeFila, props(g), abrir, (x) => tocar(x, "Anular"), (x) => tocar(x, "No anular")), "Sí, anular")).toBe(false);
    usar(MenuDeFila, props(g), abrir, (x) => tocar(x, "Anular"), (x) => tocar(x, "Sí, anular"));
    expect(anular).toHaveBeenCalledTimes(1);
  });
  it("las flechas dan la vuelta; Inicio y Fin van a las puntas; el resto no mueve", () => {
    expect([moverEnMenu("ArrowDown", 0, 2), moverEnMenu("ArrowDown", 1, 2), moverEnMenu("ArrowUp", 0, 2)]).toEqual([1, 0, 1]);
    expect([moverEnMenu("Home", 1, 2), moverEnMenu("End", 0, 2), moverEnMenu("a", 0, 2)]).toEqual([0, 1, null]);
  });
});

describe("la pantalla", () => {
  it("un solo botón lleno y las acciones de arriba", () => {
    const h = html(PantallaCaja, { estado: diaSinContar(), local: 1 as const, rol: 1 as Rol, hacer: nada });
    expect(h.match(/boton-fuerte/g)).toHaveLength(1);
    expect(texto(h)).toContain("Caja Imprimir caja Cargar gasto");
    expect(texto(h)).toContain("Falta cobrar $50.000");
    expect(texto(h)).not.toMatch(/·|\|/);
  });
});

it("lo cobrado se ve por medio y por cuenta, y suma el total (también en el celular)", () => {
  const t = texto(html(CobradoPorMedio, { estado: diaSinContar(), local: 1 }));
  const montos = [...t.matchAll(/\$([\d.]+)/g)].map((m) => Number(m[1].replaceAll(".", "")));
  expect(montos[0]).toBe(150000);
  expect(montos.slice(1).reduce((a, b) => a + b, 0)).toBe(150000);
  expect(t).toContain("Efectivo $60.000");
});
