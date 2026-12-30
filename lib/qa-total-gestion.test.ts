// QA total (odd/tasks/qa-total.md, T2): S13 a S23.
import { createElement, type ComponentType, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AjustesCuentas } from "@/components/AjustesCuentas";
import { AjustesLocal } from "@/components/AjustesLocal";
import { AjustesSeguimiento } from "@/components/AjustesSeguimiento";
import { AjustesUsuarios } from "@/components/AjustesUsuarios";
import { FilaAviso } from "@/components/FilaAviso";
import { FilaCatalogo, FormularioCatalogo } from "@/components/FilaCatalogo";
import { ListaCatalogo } from "@/components/ListaCatalogo";
import { PanelPromos } from "@/components/PanelPromos";
import { PanelSeguimiento } from "@/components/PanelSeguimiento";
import { PantallaAjustes } from "@/components/PantallaAjustes";
import { PromosActivas } from "@/components/PromosActivas";
import { anularGasto, arquear, cargarAuto, cargarGasto, cobrar, crearPromo, deshacerCobro, editarGasto } from "./acciones";
import { avisar, delLocal } from "./cambios";
import { NO_CORRESPONDE, intentar, type Comando, type Pedido, type TipoComando } from "./comandos";
import { buscarClientes, chatDe, cierreDelDia, estadoDeLaCaja } from "./consultas";
import { DIA, MINUTO } from "./formato";
import { hojaDeCaja } from "./imprimir-caja";
import { estadoDe } from "./lugares";
import { SEGUIMIENTO_INICIAL } from "./negocio";
import { resumenDeAhora } from "./pruebas/caja";
import { diaSinContar } from "./pruebas/dia-armado";
import { conCliente, nuevo, vacio } from "./pruebas/locales";
import { boton, buscarNodo, hayBoton, nodos, tocar, usar } from "./pruebas/tocar";
import { mandarAPerdidos } from "./seguimiento";
import { formaValida } from "./servidor/forma";
import type { Estado, LocalId } from "./tipos";

const servidor = vi.hoisted(() => ({ respuestas: {} as Record<string, unknown> }));
/** Contesta en el acto, sin promesa: la prueba dibuja lo que queda. */
vi.mock("@/lib/usuarios-cliente", () => {
  const contesta = (cual: string) => () => ({ then: (sigue: (r: unknown) => unknown) => sigue(servidor.respuestas[cual]) });
  return Object.fromEntries(["traerUsuarios", "agregarUsuario", "cambiarRol", "restablecerClave", "darDeBaja"].map((f) => [f, contesta(f)]));
});

const nada = () => {};
const html = <P extends object>(C: ComponentType<P>, props: P) => renderToStaticMarkup(createElement(C, props));
const texto = (x: ReactNode) => renderToStaticMarkup(createElement("div", null, x)).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const bien = (r: { ok: true; estado: Estado } | { ok: false; errores: object }) => {
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
};
/** La pausa es de toda la pantalla: cada prueba arranca mucho después de la anterior. */
let reloj = 0;
const inicio = () => (reloj += 60_000);
const evento = (t = inicio()) => ({ preventDefault: nada, timeStamp: t });
const enviar = (x: ReactNode, t?: number, cual = 0) => (nodos(x).filter((n) => n.type === "form")[cual].props.onSubmit as (ev: unknown) => void)(evento(t));
const escribir = (id: string, valor: string) => (x: ReactNode) => (buscarNodo(x, (n) => n.props.id === id).props.alCambiar as (v: string) => void)(valor);
const cambiar = (id: string, valor: string) => (x: ReactNode) => (buscarNodo(x, (n) => n.props.id === id).props.onChange as (ev: unknown) => void)({ target: { value: valor } });

let n = 0;
const comando = (tipo: TipoComando, datos: unknown, hora = 0) => ({ id: `t${++n}`, tipo, datos, hora, local: null }) as Comando;
const aplicar = (e: Estado, tipo: TipoComando, datos: unknown, hora = e.ahora) => {
  const viajado = JSON.parse(JSON.stringify(comando(tipo, datos, hora))) as Comando;
  if (!formaValida(tipo, viajado.datos)) throw new Error("forma");
  const r = intentar(e, viajado);
  if (!r.ok) throw new Error(r.motivo);
  return r.estado;
};

beforeEach(() => {
  vi.stubGlobal("document", { getElementById: () => null });
  // Los avisos abren WhatsApp en el mismo toque.
  vi.stubGlobal("window", { open: () => ({}) });
});
afterEach(() => vi.unstubAllGlobals());

describe("S13: un doble toque actúa una sola vez", () => {
  const conAviso = (tipo: "recordatorio" | "recontactar" | "baja" | "premium") => avisar(conCliente(vacio(), "c1", { 1: [40] }), 1, { clienteId: "c1", tipo, texto: "x" });
  it.each([
    ["baja", "Descartar"], ["recontactar", "Escribirle"], ["recontactar", "Mandar promo"], ["recordatorio", "Mandar recordatorio"], ["premium", "Ofrecer premium"], ["baja", "Dar de baja"],
  ] as const)("Avisos (%s): «%s», y el segundo toque no le cae al aviso que sube", (tipo, que) => {
    const estado = conAviso(tipo);
    const hacer = vi.fn();
    const t = inicio();
    const toque = (cuando: number) => usar(FilaAviso, { aviso: estado.locales[1].avisos[0], estado, local: 1 as const, hacer }, (x) => tocar(x, que, cuando));
    toque(t);
    toque(t + 200);
    expect(hacer).toHaveBeenCalledTimes(1);
    toque(t + 800);
    expect(hacer).toHaveBeenCalledTimes(2);
  });
  it("Promos activas: «Terminar» y «Avisar a 1 cliente»", () => {
    const estado = bien(crearPromo(conCliente(vacio(), "c1", { 1: [3] }), 1, { tipo: "segundoAuto", descuento: 20 }));
    for (const que of ["Terminar", "Avisar a 1 cliente"]) {
      const hacer = vi.fn();
      const t = inicio();
      const props = { estado, promos: estado.locales[1].promos, local: 1 as const, hacer, destinatarios: estado.clientes };
      for (const cuando of [t, t + 200]) usar(PromosActivas, props, (x) => tocar(x, que, cuando));
      expect(hacer).toHaveBeenCalledTimes(1);
    }
  });
  it("Promos: «Mandar a 1 cliente» y «Activar promo»", () => {
    const estado = conCliente(vacio(), "c1", { 1: [3] });
    const elegir = (x: ReactNode) => (buscarNodo(x, (y) => y.props.nombre === "promo-tipo").props.alCambiar as (v: string) => void)("traeTuAuto");
    const hacer = vi.fn();
    const t = inicio();
    usar(PanelPromos, { estado, local: 1 as const, hacer }, elegir, (x) => tocar(x, "Mandar a 1 cliente", t), (x) => tocar(x, "Mandar a 1 cliente", t + 200));
    expect(hacer).toHaveBeenCalledTimes(1);
    usar(PanelPromos, { estado, local: 1 as const, hacer }, (x) => tocar(x, "Activar promo", t + 900), (x) => tocar(x, "Activar promo", t + 1100));
    expect(hacer).toHaveBeenCalledTimes(2);
  });
  it("Seguimiento: «Mandar promo a 1 cliente»", () => {
    const hacer = vi.fn();
    const t = inicio();
    const toque = (cuando: number) => (x: ReactNode) => tocar(x, "Mandar promo a 1 cliente", cuando);
    usar(PanelSeguimiento, { estado: conCliente(vacio(), "c1", { 1: [120] }), local: 1 as const, hacer, verFicha: nada }, toque(t), toque(t + 200));
    expect(hacer).toHaveBeenCalledTimes(1);
  });
  it("catálogo: después de «Guardar cambios», el toque de más no guarda otra vez, no abre la fila de abajo ni «Agregar servicio»", () => {
    const item = nuevo().locales[1].catalogo.servicios[0];
    const guardar = vi.fn(() => null);
    const t = inicio();
    const form = { prefijo: "s", item, conDescripcion: true, boton: "Guardar cambios", guardar, cerrar: nada };
    usar(FormularioCatalogo, form, escribir("s-nombre", "Otro"), (x) => enviar(x, t), (x) => enviar(x, t + 100));
    expect(guardar).toHaveBeenCalledTimes(1);
    const abrir = vi.fn();
    const fila = (cuando: number) => (buscarNodo(FilaCatalogo({ id: "x", item, conDescripcion: true, abrir }), (y) => y.type === "button").props.onClick as (ev: unknown) => void)({ timeStamp: cuando });
    fila(t + 200);
    expect(abrir).not.toHaveBeenCalled();
    const props = { estado: nuevo(), local: 1 as const, rol: "dueno" as const, hacer: nada, cambiarClave: nada, limpiarNovedad: nada };
    expect(hayBoton(usar(PantallaAjustes, props, (x) => tocar(x, "Agregar servicio", t + 300)), "Agregar servicio")).toBe(true);
    fila(t + 900);
    expect(abrir).toHaveBeenCalledTimes(1);
  });
});

it("S14: buscar por patente trae solo esa patente; solo números, también por teléfono", () => {
  let e = conCliente(vacio(), "patente", { 1: [3] }, { autos: ["AB123CD"], telefono: "3516000000" });
  e = conCliente(e, "telefono", { 1: [3] }, { autos: ["OPL715"], telefono: "3515551234" });
  const ids = (t: string) => buscarClientes(e, 1, t).map((c) => c.id);
  expect(ids("AB123CD")).toEqual(["patente"]);
  expect(ids("ab 123")).toEqual(["patente"]);
  expect(ids("123")).toEqual(["patente", "telefono"]);
  expect(ids("0351 15 555-1234")).toEqual(["telefono"]);
});

describe("S15: si cambia el efectivo después de contar, «Volvé a contar»", () => {
  const contar = (e: Estado) => bien(arquear(e, { local: 1, contado: "52.000", nota: "" }));
  const luego = (e: Estado) => ({ ...e, ahora: e.ahora + 5 * MINUTO });
  const shampoo = (monto: string) => ({ local: 1 as const, concepto: "Shampoo", monto, medio: "efectivo" as const, categoria: "insumos" as const });
  const CAMBIOS: [string, (e: Estado) => Estado][] = [
    ["deshacer un cobro de antes", (e) => deshacerCobro(e, "l-AE101AA")],
    ["editar un gasto", (e) => bien(editarGasto(e, "g1", shampoo("3.000")))],
    ["anular un gasto", (e) => anularGasto(e, "g1")],
  ];
  it.each(CAMBIOS)("%s: Caja, la hoja impresa y el reporte no dicen «Sobran»", (_, cambio) => {
    const e = cambio(luego(contar(diaSinContar())));
    expect(estadoDeLaCaja(e, 1)).toMatchObject({ estado: "recontar", texto: "Volvé a contar", boton: "Contar la caja" });
    expect(hojaDeCaja(e, 1)).toMatchObject({ contado: null, diferencia: null, nota: null });
    const linea = resumenDeAhora(e).split("\n").find((l) => l.includes("Local 1") && l.includes("en caja"));
    expect(linea).toMatch(/en caja · hubo movimientos después de contar$/);
  });
  it("lo que faltaba al contar, con su nota, no se pierde en el reporte ni en la hoja", () => {
    const e = anularGasto(luego(bien(arquear(diaSinContar(), { local: 1, contado: "40.000", nota: "faltó cambio" }))), "g1");
    expect(resumenDeAhora(e)).toContain("al contar faltaban $12.000 (faltó cambio) · hubo movimientos después de contar");
    expect(hojaDeCaja(e, 1)).toMatchObject({ contado: null, diferencia: null, nota: "Al contar faltaban $12.000: faltó cambio" });
  });
  it("si el efectivo vuelve a ser el que se contó, vale el conteo", () => {
    const e = luego(contar(diaSinContar()));
    const ida = bien(editarGasto(e, "g1", shampoo("3.000")));
    expect(estadoDeLaCaja(bien(editarGasto(ida, "g1", shampoo("8.000"))), 1)).toMatchObject({ texto: "Coincide" });
    expect(hojaDeCaja(e, 1)).toMatchObject({ contado: 52000, diferencia: 0 });
  });
  it("un conteo viejo, sin lo que tenía que haber, sigue con la regla de antes", () => {
    const e = luego(contar(diaSinContar()));
    const viejo = { ...e, arqueos: e.arqueos.map(({ local, contado, nota, hora }) => ({ local, contado, nota, hora })) };
    expect(cierreDelDia(anularGasto(viejo, "g1")).locales[0].arqueo).toMatchObject({ diferencia: -8000, cambioDespues: false });
    expect(estadoDeLaCaja(cobrar(viejo, "l-AE105AA", "efectivo"), 1)).toMatchObject({ estado: "recontar" });
    expect(cierreDelDia(bien(cargarGasto(viejo, shampoo("1.000")))).locales[0].arqueo?.cambioDespues).toBe(true);
  });
});

describe("S16 y S17: a quiénes se les manda", () => {
  const muchos = (cuantos: number, dias = 120) =>
    Array.from({ length: cuantos }).reduce<Estado>((e, _, i) => conCliente(e, `c${i}`, { 1: [dias] }, { nombre: `Persona ${i}`, telefono: `35160000${10 + i}` }), vacio());
  it("sin clientes, «Mandar a 0 clientes» y «Avisar a 0 clientes» no se pueden tocar", () => {
    const hacer = vi.fn();
    const elegir = (v: string) => (x: ReactNode) => (buscarNodo(x, (y) => y.props.nombre === "promo-tipo").props.alCambiar as (w: string) => void)(v);
    for (const tipo of ["traeTuAuto", "libre"]) {
      const x = usar(PanelPromos, { estado: vacio(), local: 1 as const, hacer }, elegir(tipo));
      expect(boton(x, "Mandar a 0 clientes").props.disabled).toBe(true);
    }
    expect(boton(usar(PanelPromos, { estado: vacio(), local: 1 as const, hacer }), "Activar promo").props.disabled).toBeFalsy();
    const e = bien(crearPromo(vacio(), 1, { tipo: "segundoAuto", descuento: 20 }));
    expect(boton(usar(PromosActivas, { estado: e, promos: e.locales[1].promos, local: 1 as const, hacer, destinatarios: [] }), "Avisar a 0 clientes").props.disabled).toBe(true);
  });
  it("Promos: antes de mandar se ve a quiénes, corto", () => {
    const x = usar(PanelPromos, { estado: muchos(9), local: 1 as const, hacer: nada }, (y) =>
      (buscarNodo(y, (z) => z.props.nombre === "promo-tipo").props.alCambiar as (w: string) => void)("traeTuAuto"));
    expect(texto(x)).toContain("Persona 0, Persona 1, Persona 2, Persona 3, Persona 4 y 4 más");
  });
  it("Seguimiento: a los perdidos, con sus nombres; el que recibió otra cosa no figura", () => {
    const e = muchos(3);
    const conOtro = { ...e, locales: { ...e.locales, 1: { ...e.locales[1], contactos: [{ clienteId: "c1", tipo: "recontacto" as const, hora: e.ahora - DIA }] } } };
    const props = { estado: conOtro, local: 1 as const, hacer: nada, verFicha: nada };
    const t = texto(createElement(PanelSeguimiento, props));
    expect(t).toContain("Mandar promo a 2 clientes");
    expect(t).toContain("Persona 0, Persona 2 ");
    expect(t).toContain("Le llegó otro mensaje");
    expect(t).not.toMatch(/tienen? la promo/);
  });
  it("«Ya tienen la promo» solo si la recibieron", () => {
    const e = muchos(1);
    const ver = (estado: Estado) => texto(createElement(PanelSeguimiento, { estado, local: 1 as const, hacer: nada, verFicha: nada }));
    const escrito = { ...e, locales: { ...e.locales, 1: { ...e.locales[1], contactos: [{ clienteId: "c0", tipo: "recontacto" as const, hora: e.ahora - DIA }] } } };
    expect(ver(escrito)).toContain("Ya les llegó otro mensaje hace menos de 7 días.");
    expect(ver(escrito)).not.toMatch(/tienen? la promo/);
    expect(ver(mandarAPerdidos(e, 1))).toContain("Ya tienen la promo. No se les manda otra por 7 días.");
  });
});

it.each([[60, "Ya pasaron dos meses del premium"], [45, "Ya pasaron 45 días del premium"], [30, "Ya pasó un mes del premium"], [90, "Ya pasaron tres meses del premium"]])(
  "S18: con la cera a %i días, la oferta dice «%s»", (dias, frase) => {
    let e = avisar(conCliente(vacio(), "c1", { 1: [dias] }), 1, { clienteId: "c1", tipo: "premium", texto: "x" });
    e = aplicar(e, "editarDiasCera", { local: 1, texto: String(dias) });
    e = aplicar(e, "ofrecerPremium", { local: 1, avisoId: e.locales[1].avisos[0].id });
    expect(chatDe(e, 1, "c1").at(-1)?.texto).toContain(`${frase} del AB123CD y la cera se va gastando.`);
  },
);

describe("S19: subir el cupo de detailing hace entrar al que espera", () => {
  function tres() {
    let e: Estado = vacio();
    for (let i = 0; i < 3; i++) e = bien(cargarAuto(e, { patente: `AB${100 + i}CD`, telefono: `351600000${i}`, servicio: "detailing", local: 1, nombre: "Rita", detailing: true }));
    return e;
  }
  const etapas = (e: Estado) => e.lavados.map(estadoDe);
  it("entra el primero de la fila, a esa hora, y nunca más que el cupo", () => {
    const e = tres();
    expect(etapas(e)).toEqual(["lavando", "esperando", "esperando"]);
    const r = aplicar(e, "editarCupos", { local: 1, datos: { detailing: "2" }, entran: true }, e.ahora + MINUTO);
    expect(etapas(r)).toEqual(["lavando", "lavando", "esperando"]);
    expect(r.lavados[1].empezo).toBe(e.ahora + MINUTO);
    expect(etapas(aplicar(r, "editarCupos", { local: 1, datos: { detailing: "1" }, entran: true }))).toEqual(["lavando", "lavando", "esperando"]);
  });
  it("un comando de antes, sin `entran`, se reaplica igual: no mueve la fila", () => {
    const e = tres();
    expect(etapas(aplicar(e, "editarCupos", { local: 1, datos: { secado: "4", detailing: "2" } }, e.ahora + MINUTO))).toEqual(["lavando", "esperando", "esperando"]);
  });
  it("Ajustes lo manda", () => {
    const aplicarA = vi.fn<(x: unknown, y?: unknown) => null>(() => null);
    usar(AjustesLocal, { estado: vacio(), local: 1 as const, aplicar: aplicarA }, (x) => (buscarNodo(x, (y) => y.props.id === "local-detailing").props.alCambiar as (v: string) => void)("2"),
      (x) => (buscarNodo(x, (y) => y.type === "form").props.onSubmit as (ev: unknown) => void)({ preventDefault: nada, timeStamp: 1e7 }));
    expect(aplicarA.mock.calls[0][0]).toEqual([{ tipo: "editarCupos", datos: { local: 1, entran: true, datos: { detailing: "2" } } }]);
  });
});

describe("S20: Seguimiento no pisa lo de otro equipo", () => {
  const con = (e: Estado, c: object): Estado => ({ ...e, locales: { ...e.locales, 1: { ...e.locales[1], seguimiento: { ...e.locales[1].seguimiento, ...c } } } });
  const props = (estado: Estado, hacer = vi.fn()) => ({ estado, local: 1 as const, hacer, limpiarNovedad: nada });
  it("si otro guarda con la pantalla abierta, se ve lo nuevo y «Guardar cambios» sigue sin habilitar", () => {
    const p = props(vacio());
    const x = usar(AjustesSeguimiento, p, () => { p.estado = con(p.estado, { diasPerdido: 120 }); }, nada);
    expect(buscarNodo(x, (y) => y.props.id === "seguimiento-diasPerdido").props.value).toBe("120");
    expect(boton(x, "Guardar cambios").props.disabled).toBe(true);
  });
  it("manda solo lo que cambió (S21), también el envío", () => {
    const p = props(vacio());
    const envio = (x: ReactNode) => (buscarNodo(x, (y) => y.props.nombre === "envio-recordatorio").props.alCambiar as (v: string) => void)("apruebo");
    const x = usar(AjustesSeguimiento, p, cambiar("seguimiento-diasRecontactar", "20"), () => { p.estado = con(p.estado, { diasPerdido: 120 }); }, envio, enviar);
    expect(p.hacer.mock.calls.map((c) => c[0])).toEqual([{ tipo: "editarSeguimiento", datos: { local: 1, datos: { diasRecontactar: "20", automatico: false } } }]);
    expect(buscarNodo(x, (y) => y.props.id === "seguimiento-diasRecontactar").props.value).toBe("15");
  });
  it("con un valor malo no manda nada, y el error queda en su campo", () => {
    const p = props(vacio());
    const x = usar(AjustesSeguimiento, p, cambiar("seguimiento-diasPerdido", "5"), enviar);
    expect(p.hacer).not.toHaveBeenCalled();
    expect(buscarNodo(x, (y) => y.props.id === "seguimiento-diasPerdido").props).toMatchObject({ value: "5", "aria-invalid": true });
    expect(texto(x)).toContain("Días enteros, de 30 a 730.");
  });
  it("«Volver al original» manda todo", () => {
    const p = props(con(vacio(), { diasPerdido: 120 }));
    usar(AjustesSeguimiento, p, (x) => tocar(x, "Volver al original", inicio()));
    const despues = aplicar(p.estado, "editarSeguimiento", p.hacer.mock.calls[0][0].datos);
    expect(despues.locales[1].seguimiento).toEqual(SEGUIMIENTO_INICIAL);
  });
});

describe("S21: cada comando manda solo lo que cambió", () => {
  const servicio = (e: Estado) => delLocal(e, 1).catalogo.servicios[0];
  const adicional = (e: Estado) => delLocal(e, 1).catalogo.extras[0];
  /** Lo que mandan dos equipos a la vez, y cómo tiene que quedar. */
  const CASOS: [TipoComando, object, object, object, (e: Estado) => unknown, unknown][] = [
    ["editarServicio", { servicio: "tradicional" }, { precio: "33.000" }, { nombre: "Clásico" }, servicio,
      { id: "tradicional", nombre: "Clásico", descripcion: "Carrocería e interior.", precio: 33000, activo: true }],
    ["editarAdicional", { extra: "motor" }, { precio: "21.000" }, { nombre: "Motor completo" }, adicional, { id: "motor", nombre: "Motor completo", precio: 21000, activo: true }],
    ["editarHorario", {}, { abre: "8" }, { cierra: "20", lugares: "6" }, (e) => [e.locales[1].horario, e.locales[1].lugares],
      [{ abre: 8, cierra: 20, cerrados: [0] }, 6]],
    ["editarCupos", {}, { secado: "6" }, { detailing: "3" }, (e) => e.locales[1].cupos, { secado: 6, detailing: 3 }],
    ["editarSeguimiento", {}, { diasPerdido: "100", automatico: false }, { textoPromo: "Volvé" }, (e) => e.locales[1].seguimiento,
      { ...SEGUIMIENTO_INICIAL, diasPerdido: 100, automatico: false, textoPromo: "Volvé" }],
  ];
  it.each(CASOS)("%s: dos equipos con campos distintos no se pisan", (tipo, de, uno, otro, ver, queda) => {
    const mandar = (e: Estado, datos: object) => aplicar(e, tipo, { local: 1, ...de, datos });
    const e = vacio();
    expect(ver(mandar(mandar(e, uno), otro))).toEqual(queda);
    expect(ver(mandar(mandar(e, otro), uno))).toEqual(queda);
    expect(mandar(e, uno).locales[2]).toEqual(e.locales[2]);
  });
  it.each(CASOS)("%s: sin ningún campo, no corresponde", (tipo, de) => {
    const e = vacio();
    for (const datos of [{}]) {
      expect(formaValida(tipo, { local: 1, ...de, datos })).toBe(true);
      expect(intentar(e, comando(tipo, { local: 1, ...de, datos }, e.ahora))).toEqual({ ok: false, motivo: NO_CORRESPONDE });
    }
  });
  it.each(CASOS)("%s: un campo desconocido o de otro tipo no pasa la forma", (tipo, de, uno) => {
    const campo = Object.keys(uno)[0];
    for (const datos of [{ ...uno, otro: "1" }, { [campo]: 5 }, { [campo]: null }, null, [], "x"]) expect(formaValida(tipo, { local: 1, ...de, datos })).toBe(false);
    expect(formaValida(tipo, { local: 1, ...de })).toBe(false);
  });
  it("los días: ni otro día ni otro tipo", () => {
    // «Días que abre» se sacó (S25): ese campo ya no entra; la lista entera de antes, sí.
    expect(formaValida("editarHorario", { local: 1, datos: { dias: { 1: false } } })).toBe(false);
    expect(formaValida("editarHorario", { local: 1, datos: { abre: "9", cierra: "19", cerrados: [0], lugares: "5" } })).toBe(true);
  });
  it("para crear sigue haciendo falta todo", () => {
    expect(formaValida("crearServicio", { local: 1, datos: { nombre: "Motos" } })).toBe(false);
    expect(formaValida("crearAdicional", { local: 1, datos: { nombre: "Cera" } })).toBe(false);
  });
  it("los errores dicen lo mismo", () => {
    const e = vacio();
    const motivo = (tipo: TipoComando, datos: object) => intentar(e, comando(tipo, { local: 1, ...datos }, e.ahora));
    expect(motivo("editarHorario", { datos: { cierra: "8" } })).toEqual({ ok: false, motivo: "Cierra después de abrir: poné horas de 0 a 24, por ejemplo de 9 a 19." });
    expect(motivo("editarHorario", { datos: { cerrados: [0, 1, 2, 3, 4, 5, 6] } })).toEqual({ ok: false, motivo: "Tiene que abrir al menos un día." });
    expect(motivo("editarServicio", { servicio: "tradicional", datos: { nombre: "Premium" } })).toEqual({ ok: false, motivo: "Ya hay un servicio «Premium» en Local 1." });
    expect(motivo("editarServicio", { servicio: "no-esta", datos: { precio: "1" } })).toEqual({ ok: false, motivo: "Ese servicio no está en Local 1." });
    expect(motivo("editarCupos", { datos: { secado: "0" } })).toEqual({ ok: false, motivo: "Poné cuántos autos entran en secado, de 1 a 20." });
    expect(motivo("editarSeguimiento", { datos: { diasPerdido: "1" } })).toEqual({ ok: false, motivo: "Días enteros, de 30 a 730." });
  });
  it("los comandos completos de antes, guardados o en la cola, dan lo mismo: pisan todo", () => {
    const VIEJOS: [TipoComando, object][] = [
      ["editarServicio", { local: 1, servicio: "tradicional", datos: { nombre: " Tradi  cional ", descripcion: "", precio: "$ 31.000" } }],
      ["editarAdicional", { local: 1, extra: "motor", datos: { nombre: "Motor", precio: "7.000" } }],
      ["editarHorario", { local: 1, datos: { abre: "8", cierra: "20", cerrados: [6, 0, 0], lugares: " 4 " } }],
      ["editarCupos", { local: 1, datos: { secado: "5", detailing: "2" } }],
      ["editarSeguimiento", { local: 1, datos: { diasPrimeraVez: "10", diasRecontactar: "11", diasPerdido: "40", diasEntreMensajes: "5", automatico: false, textoRecordatorio: " Hola ", textoPromo: "Promo" } }],
    ];
    const antes = aplicar(aplicar(vacio(), "editarHorario", { local: 1, datos: { abre: "7" } }), "editarServicio", { local: 1, servicio: "tradicional", datos: { nombre: "Otro" } });
    const e = VIEJOS.reduce((x, [tipo, datos]) => aplicar(x, tipo, datos), antes);
    const l = antes.locales[1];
    expect(e).toEqual({
      ...antes,
      locales: {
        ...antes.locales,
        1: {
          ...l,
          catalogo: {
            servicios: l.catalogo.servicios.map((s) => (s.id === "tradicional" ? { ...s, nombre: "Tradi cional", descripcion: "", precio: 31000 } : s)),
            extras: l.catalogo.extras.map((x) => (x.id === "motor" ? { ...x, precio: 7000 } : x)),
          },
          horario: { abre: 8, cierra: 20, cerrados: [0, 6] },
          lugares: 4,
          cupos: { secado: 5, detailing: 2 },
          seguimiento: { diasPrimeraVez: 10, diasRecontactar: 11, diasPerdido: 40, diasEntreMensajes: 5, automatico: false, textoRecordatorio: "Hola", textoPromo: "Promo" },
        },
      },
    });
  });
  it("la pantalla manda solo lo tocado: el precio, la hora, un cupo", () => {
    const e = vacio();
    const manda = vi.fn<(p: Pedido[], t: string) => null>(() => null);
    usar(AjustesLocal, { estado: e, local: 1 as const, aplicar: manda }, escribir("local-secado", "6"), escribir("local-abre", "8"), enviar);
    expect(manda.mock.calls[0][0]).toEqual([
      { tipo: "editarHorario", datos: { local: 1, datos: { abre: "8" } } },
      { tipo: "editarCupos", datos: { local: 1, entran: true, datos: { secado: "6" } } },
    ]);
    const { servicios, extras } = e.locales[1].catalogo;
    const editar = (props: object, id: string) => {
      const x = usar(ListaCatalogo as (p: object) => ReactNode, { estado: e, local: 1, aplicar: manda, abierto: id, abrir: nada, ...props });
      const form = buscarNodo(x, (y) => y.type === FormularioCatalogo).props as unknown as Parameters<typeof FormularioCatalogo>[0];
      usar(FormularioCatalogo, form, escribir(`${form.prefijo}-precio`, "39.000"), enviar);
      return manda.mock.calls.at(-1);
    };
    expect(editar({ tipo: "servicios", items: servicios }, "premium")).toEqual([
      [{ tipo: "editarServicio", datos: { local: 1, servicio: "premium", datos: { precio: "39.000" } } }], "Premium: guardado."]);
    expect(editar({ tipo: "adicionales", items: extras }, "motor")?.[0]).toEqual([{ tipo: "editarAdicional", datos: { local: 1, extra: "motor", datos: { precio: "39.000" } } }]);
  });
  it("guardar sin tocar nada cierra el formulario y no manda nada", () => {
    const guardar = vi.fn(() => null);
    const cerrar = vi.fn();
    usar(FormularioCatalogo, { prefijo: "s", item: vacio().locales[1].catalogo.servicios[0], conDescripcion: true, boton: "Guardar cambios", guardar, cerrar }, enviar);
    expect([guardar.mock.calls.length, cerrar.mock.calls.length]).toEqual([0, 1]);
  });
});

describe("S22: la clave temporal y los errores, donde se está", () => {
  const usuarios = [
    { id: "yo", nombre: "Tomás", email: "t@x.test", rol: "dueno", alta: 0 },
    { id: "u1", nombre: "Ana", email: "ana@x.test", rol: 1, alta: 0 },
    { id: "u2", nombre: "Gus", email: "gus@x.test", rol: 2, alta: 0 },
  ];
  const props = { estado: vacio(), cambiarClave: nada };
  beforeEach(() => {
    vi.stubGlobal("window", { confirm: () => true });
    servidor.respuestas = {
      traerUsuarios: { ok: true, datos: { usuarios, yo: "yo" } },
      agregarUsuario: { ok: true, datos: { usuario: usuarios[2], clave: "clave-nueva" } },
      restablecerClave: { ok: true, datos: { clave: "clave-otra" } },
      cambiarRol: { ok: false, error: "No se pudo el rol." },
    };
  });
  const formulario = (x: ReactNode) => nodos(x).filter((y) => y.type === "form").at(-1);
  const fila = (x: ReactNode, cual: number) => nodos(x).filter((y) => y.type === "li")[cual];
  const enFila = (cual: number, que: string) => (x: ReactNode) => tocar(fila(x, cual), que, inicio());
  it("al agregar, la clave y el error salen en el formulario", () => {
    const x = usar(AjustesUsuarios, props, enviar);
    expect(texto(formulario(x))).toContain("clave-nueva");
    expect(texto(x).match(/clave-nueva/g)).toHaveLength(1);
    servidor.respuestas.agregarUsuario = { ok: false, error: "Poné el mail." };
    const mal = usar(AjustesUsuarios, props, enviar);
    expect(texto(formulario(mal))).toContain("Poné el mail.");
    expect(texto(mal).match(/Poné el mail\./g)).toHaveLength(1);
  });
  it("lo de un usuario sale en su fila, y la clave no se pierde si después falla otra cosa", () => {
    const x = usar(AjustesUsuarios, props, enviar, enFila(1, "Restablecer clave"));
    expect(texto(fila(x, 1))).toContain("clave-otra");
    expect(texto(formulario(x))).not.toContain("clave-");
    const guardarRol = (y: ReactNode) => enviar(fila(y, 2));
    const mal = usar(AjustesUsuarios, props, enviar, enFila(1, "Restablecer clave"), enFila(2, "Cambiar rol"), guardarRol);
    expect(texto(fila(mal, 2))).toContain("No se pudo el rol.");
    expect(texto(fila(mal, 1))).toContain("clave-otra");
  });
});

it("S23: no se muestran direcciones inventadas", () => {
  for (const local of [1, 2] as LocalId[]) expect(html(AjustesLocal, { estado: vacio(), local, aplicar: () => null })).not.toMatch(/Dirección|Córdoba/);
});

describe("segunda vuelta del QA", () => {
  it("contar sin internet: vale lo que decía la pantalla; si otro movió la caja, «Volvé a contar» y el conteo no se pierde", () => {
    const e = diaSinContar();
    const movida = anularGasto(e, "g1");
    const datos = { local: 1, contado: "52.000", nota: "", esperado: 52000 };
    const r = aplicar(movida, "arquear", datos);
    expect(r.arqueos.at(-1)).toMatchObject({ contado: 52000, esperado: 52000 });
    expect(estadoDeLaCaja(r, 1)).toMatchObject({ estado: "recontar" });
    expect(estadoDeLaCaja(aplicar(e, "arquear", datos), 1)).toMatchObject({ texto: "Coincide" });
    expect(formaValida("arquear", { ...datos, esperado: "52000" })).toBe(false);
  });
  it("doble toque en «Quitar» quita una sola cuenta", () => {
    const hacer = vi.fn();
    const e = { ...vacio(), cuentas: ["Galicia", "Naranja X"] };
    const t = 9e9;
    usar(AjustesCuentas, { estado: e, hacer, limpiarNovedad: nada }, (x) => tocar(x, "Quitar", t), (x) => tocar(x, "Quitar", t + 200));
    expect(hacer).toHaveBeenCalledTimes(1);
  });
});
