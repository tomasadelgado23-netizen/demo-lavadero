import { createElement, type ComponentProps, type ComponentType, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AjustesLocal } from "@/components/AjustesLocal";
import { AjustesMensajes } from "@/components/AjustesMensajes";
import { PantallaAvisos } from "@/components/Avisos";
import { FichaCliente } from "@/components/FichaCliente";
import { FormularioCatalogo } from "@/components/FilaCatalogo";
import { ListaCatalogo } from "@/components/ListaCatalogo";
import { PanelSeguimiento } from "@/components/PanelSeguimiento";
import { PantallaAjustes } from "@/components/PantallaAjustes";
import { PantallaClientes } from "@/components/PantallaClientes";
import { RecibePromos } from "@/components/RecibePromos";
import { avisar } from "./cambios";
import { erroresDe } from "./probar-todos";
import { conCliente, nuevo, vacio } from "./pruebas/locales";
import { boton, buscarNodo, hayBoton, nodos, tocar, usar } from "./pruebas/tocar";
import { patenteDelAviso, razonDelAviso } from "./razon-aviso";
import type { Aviso, Estado } from "./tipos";

/** Menos es más (S10, S11, S13): Clientes, la ficha, Avisos y Ajustes. */
const nada = () => {};
const html = <P extends object>(C: ComponentType<P>, props: P) => renderToStaticMarkup(createElement(C, props));
const texto = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
/** Escribe en un campo por su id. */
const escribir = (id: string, valor: string) => (x: ReactNode) => (buscarNodo(x, (n) => n.props.id === id).props.alCambiar as (v: string) => void)(valor);
/** Cada envío, un minuto después: el doble toque no cuenta (QA total, S13). */
let reloj = 0;
const enviar = (x: ReactNode) => (buscarNodo(x, (n) => n.type === "form").props.onSubmit as (ev: unknown) => void)({ preventDefault: nada, timeStamp: (reloj += 60_000) });
const error = (x: ReactNode, id: string) => buscarNodo(x, (n) => n.props.id === id).props.error;

beforeEach(() => vi.stubGlobal("document", { getElementById: () => null }));
afterEach(() => vi.unstubAllGlobals());

describe("varios cambios juntos: se prueban todos antes de mandar", () => {
  it("junta los errores de cada pedido; si todos valen, null", () => {
    const e = vacio();
    const mal = erroresDe(e, [
      { tipo: "editarNegocio", datos: { texto: " " } },
      { tipo: "editarDiasCera", datos: { local: 1, texto: "3" } },
    ]);
    expect(Object.keys(mal ?? {})).toEqual(["negocio", "dias"]);
    expect(erroresDe(e, [{ tipo: "editarDiasCera", datos: { local: 1, texto: "30" } }])).toBeNull();
    expect(erroresDe(e, [])).toBeNull();
  });
});

describe("ficha: un solo «Guardar cambios» (S10)", () => {
  const e = conCliente(vacio(), "c1", { 1: [3] });
  const ficha = (...pasos: ((x: ReactNode) => void)[]) => {
    const hacer = vi.fn();
    const fin = usar(FichaCliente, { estado: e, local: 1 as const, hacer, cliente: e.clientes[0], volver: nada }, ...pasos);
    return { fin, pedidos: hacer.mock.calls.map((c) => c[0]) };
  };
  const NOMBRE = { tipo: "nombrarCliente", datos: { clienteId: "c1", nombre: "Juan Paz" } };
  const TELEFONO = { tipo: "corregirTelefono", datos: { clienteId: "c1", telefono: "351 612 9999" } };

  it("con los dos cambiados manda los dos, una vez cada uno", () => {
    expect(ficha(escribir("ficha-nombre", "Juan Paz"), escribir("ficha-telefono", "351 612 9999"), enviar).pedidos).toEqual([NOMBRE, TELEFONO]);
  });
  it("manda solo lo que cambió, y sin cambios no se puede guardar", () => {
    expect(ficha(escribir("ficha-nombre", "Juan Paz"), enviar).pedidos).toEqual([NOMBRE]);
    expect(ficha(escribir("ficha-telefono", "351 612 9999"), enviar).pedidos).toEqual([TELEFONO]);
    const igual = ficha(escribir("ficha-telefono", "0351 15 555-0001"), enviar);
    expect(igual.pedidos).toEqual([]);
    expect(boton(igual.fin, "Guardar cambios").props.disabled).toBe(true);
  });
  it.each(["12", ""])("con el WhatsApp mal («%s») no manda nada, tampoco el nombre, y el error queda en el campo", (mal) => {
    const { fin, pedidos } = ficha(escribir("ficha-nombre", "Juan Paz"), escribir("ficha-telefono", mal), enviar);
    expect(pedidos).toEqual([]);
    expect(error(fin, "ficha-telefono")).toBe("Poné el celular con característica, por ejemplo 351 555 1234.");
  });
  it("«Recibe promos» es una casilla y manda el cambio", () => {
    const hacer = vi.fn();
    const casilla = usar(RecibePromos, { cliente: e.clientes[0], hacer }, (x) =>
      (buscarNodo(x, (n) => n.type === "input").props.onChange as (ev: unknown) => void)({ target: { checked: false } }));
    expect(buscarNodo(casilla, (n) => n.type === "input").props).toMatchObject({ type: "checkbox", checked: true });
    expect(hacer.mock.calls[0][0]).toEqual({ tipo: "recibirPromos", datos: { clienteId: "c1", recibe: false } });
  });
  it("los lavados: «Sin cobrar» en ámbar; el filtro por patente, solo con más de un auto; más de 20, con «Ver más»", () => {
    const dibujar = (x: Estado) => html(FichaCliente, { estado: x, local: 1, hacer: nada, cliente: x.clientes[0], volver: nada });
    expect(dibujar(e)).toMatch(/text-ambar-texto[^>]*>Sin cobrar/);
    expect(dibujar(e)).not.toContain('aria-label="Qué auto"');
    expect(dibujar(conCliente(vacio(), "c1", { 1: [3] }, { autos: ["AB123CD", "OPL715"] }))).toContain('aria-label="Qué auto"');
    const muchos = dibujar(conCliente(vacio(), "c1", { 1: Array.from({ length: 21 }, (_, i) => i + 1) }));
    expect(muchos.match(/<li/g)).toHaveLength(20);
    expect(texto(muchos)).toContain("Ver más");
  });
});

describe("Clientes (S10)", () => {
  const muchos = (n: number) =>
    Array.from({ length: n }, (_, i) => i).reduce<Estado>(
      (e, i) => conCliente(e, `c${i}`, { 1: [i] }, { nombre: i === 0 ? null : `Cliente ${i}`, telefono: `35155${10000 + i}` }),
      vacio(),
    );
  const props = (estado: Estado) => ({ estado, local: 1 as const, hacer: nada });

  it("toda la fila es el botón: nombre o teléfono, patente y cuándo vino", () => {
    const h = html(PantallaClientes, props(muchos(3)));
    const filas = h.match(/<li.*?<\/li>/g) ?? [];
    expect(filas).toHaveLength(3);
    for (const f of filas) expect(f).toMatch(/^<li><button.*<svg.*<\/button><\/li>$/);
    expect(filas.map(texto)).toEqual(["3515510000 AB 123 CD Hoy", "Cliente 1 3515510001 AB 123 CD Ayer", "Cliente 2 3515510002 AB 123 CD Hace 2 días"]);
    expect(h).toContain('placeholder="Nombre, patente o teléfono"');
    expect(h).toMatch(/<label for="buscar-cliente"[^>]*>Buscar cliente/);
  });
  it("de a 50, y «Ver más» trae las que siguen", () => {
    const e = muchos(51);
    const filas = (x: ReactNode) => nodos(x).filter((n) => n.type === "li").length;
    const antes = usar(PantallaClientes, props(e));
    expect([filas(antes), hayBoton(antes, "Ver más")]).toEqual([50, true]);
    const despues = usar(PantallaClientes, props(e), (x) => tocar(x, "Ver más"));
    expect([filas(despues), hayBoton(despues, "Ver más")]).toEqual([51, false]);
  });
  it("sigue encontrando por el modelo", () => {
    const e = muchos(3);
    const conModelo = { ...e, lavados: e.lavados.map((l) => (l.clienteId === "c1" ? { ...l, modelo: "Mobi" } : l)) };
    const x = usar(PantallaClientes, props(conModelo), (y) =>
      (buscarNodo(y, (n) => n.props.id === "buscar-cliente").props.onChange as (ev: unknown) => void)({ target: { value: "mobi" } }));
    const filas = renderToStaticMarkup(x as ReactElement).match(/<li.*?<\/li>/g) ?? [];
    expect(filas.map(texto)).toEqual(["Cliente 1 3515510001 AB 123 CD Ayer"]);
  });
  it("Seguimiento muestra a los perdidos con el mensaje y a cuántos se les manda", () => {
    const e = conCliente(vacio(), "c1", { 1: [120] });
    const hacer = vi.fn();
    const x = usar(PanelSeguimiento, { estado: e, local: 1 as const, hacer, verFicha: nada }, (y) => tocar(y, "Mandar promo a 1 cliente"));
    expect(hacer.mock.calls[0][0]).toEqual({ tipo: "mandarAPerdidos", datos: { local: 1 } });
    expect(nodos(x).some((n) => typeof n.props.texto === "string" && n.props.texto.includes("15% de descuento"))).toBe(true);
    expect(texto(html(PanelSeguimiento, { estado: vacio(), local: 1, hacer: nada, verFicha: nada }))).toBe("Todos vienen a su ritmo.");
  });
});

describe("Avisos (S11)", () => {
  const aviso = (tipo: Aviso["tipo"], t: string): Aviso => ({ id: "a1", clienteId: "c1", tipo, texto: t, hora: 0, resuelto: false });
  it.each([
    ["recordatorio", "Raúl (KTR219) venía cada 15 días y hace 34 que no viene. ¿Le mandás el recordatorio?", "Venía cada 15 días y hace 34 que no viene"],
    ["recordatorio", "KTR219 venía cada 15 días y hace 34 que no viene. ¿Le mandás el recordatorio?", "Venía cada 15 días y hace 34 que no viene"],
    ["recontactar", "Raúl (KTR219) no vuelve hace 50 días, venía cada 12. ¿Lo recontactás?", "No vuelve hace 50 días, venía cada 12"],
    ["premium", "Marta Gómez hizo super premium al AB123CD hace 62 días. La cera ya no protege: es buen momento para ofrecerle otro.", "Hizo super premium hace 62 días"],
    ["premium", "Otro texto.", "Otro texto."],
    ["baja", "BAJA", "Pidió no recibir más promos"],
    ["baja", "Baja, y me rayaron el auto", "Pidió no recibir más promos: «Baja, y me rayaron el auto»"],
  ] as const)("%s: la razón sale del aviso, sin repetir quién es", (tipo, t, razon) => {
    expect(razonDelAviso(aviso(tipo, t))).toBe(razon);
  });
  it("la patente es la del auto del que habla el aviso", () => {
    expect(patenteDelAviso(aviso("premium", "hizo premium al OPL715 hace 62 días"), ["AB123CD", "OPL715"])).toBe("OPL715");
    expect(patenteDelAviso(aviso("baja", "BAJA"), ["AB123CD", "OPL715"])).toBe("AB123CD");
  });
  it("cada aviso con «Descartar» y su acción exacta, sin botones llenos y descriptos por su fila", () => {
    const base = conCliente(vacio(), "c1", { 1: [40] });
    const pantalla = (tipo: Aviso["tipo"]) => html(PantallaAvisos, { estado: avisar(base, 1, { clienteId: "c1", tipo, texto: "BAJA" }), local: 1, hacer: nada });
    const botones = (h: string) => (h.match(/<button.*?<\/button>/g) ?? []).map(texto);
    expect(botones(pantalla("recordatorio"))).toEqual(["Descartar", "Mandar recordatorio"]);
    expect(botones(pantalla("recontactar"))).toEqual(["Descartar", "Escribirle", "Mandar promo"]);
    expect(botones(pantalla("premium"))).toEqual(["Descartar", "Ofrecer premium"]);
    expect(botones(pantalla("baja"))).toEqual(["Descartar", "Dar de baja"]);
    const h = pantalla("recontactar");
    expect(h).not.toMatch(/boton-(principal|fuerte)/);
    expect(h.match(/<button[^>]*aria-describedby/g)).toHaveLength(3);
    expect(texto(html(PantallaAvisos, { estado: base, local: 1, hacer: nada }))).toBe("Avisos No hay avisos.");
  });
});

describe("Ajustes: el catálogo se edita de a uno (S13)", () => {
  const props = { estado: nuevo(), local: 1 as const, hacer: nada, cambiarClave: nada, limpiarNovedad: nada };
  type Lista = ComponentProps<typeof ListaCatalogo>;
  const lista = (x: ReactNode) => buscarNodo(x, (n) => n.type === ListaCatalogo).props as unknown as Lista;
  const formularios = (h: string) => h.match(/<form/g)?.length ?? 0;

  it("arranca sin ninguno abierto; tocar otro cierra el anterior", () => {
    expect(formularios(html(ListaCatalogo, lista(usar(PantallaAjustes, props))))).toBe(0);
    const h = html(ListaCatalogo, lista(usar(PantallaAjustes, props, (x) => lista(x).abrir("premium"), (x) => lista(x).abrir("tradicional"))));
    expect(formularios(h)).toBe(1);
    expect(h).toContain('id="servicio-tradicional-nombre"');
    expect(h).not.toContain('id="servicio-premium-nombre"');
  });
  it("«Agregar servicio» abre el mismo formulario, vacío, y es el único botón lleno", () => {
    const x = usar(PantallaAjustes, props, (y) => lista(y).abrir("premium"), (y) => tocar(y, "Agregar servicio", (reloj += 60_000)));
    expect(hayBoton(x, "Agregar servicio")).toBe(false);
    const h = html(ListaCatalogo, lista(x));
    expect(formularios(h)).toBe(1);
    expect(h).toContain('id="servicio-nuevo-nombre"');
    expect(h.match(/boton-(fuerte|principal)/g)).toHaveLength(1);
  });
  it("el precio mal deja el formulario abierto con el error en el campo; bien, lo cierra", () => {
    const cerrar = vi.fn();
    const guardar = vi.fn((v: { precio: string }) => (v.precio === "no" ? { precio: "Poné el precio." } : null));
    const servicio = props.estado.locales[1].catalogo.servicios[0];
    const form = { prefijo: "servicio-x", item: servicio, conDescripcion: true, boton: "Guardar cambios", guardar, cerrar };
    const mal = usar(FormularioCatalogo, form, escribir("servicio-x-precio", "no"), enviar);
    expect(error(mal, "servicio-x-precio")).toBe("Poné el precio.");
    expect(cerrar).not.toHaveBeenCalled();
    usar(FormularioCatalogo, form, escribir("servicio-x-precio", "31.000"), enviar);
    expect(guardar.mock.calls.at(-1)?.[0]).toEqual({ nombre: "Tradicional", descripcion: "Carrocería e interior.", precio: "31.000" });
    expect(cerrar).toHaveBeenCalledTimes(1);
  });
  it("lo que no se ofrece va al final y lo dice", () => {
    const e = nuevo();
    const { catalogo } = e.locales[1];
    const servicios = catalogo.servicios.map((s) => (s.id === "tradicional" ? { ...s, activo: false } : s));
    const estado = { ...e, locales: { ...e.locales, 1: { ...e.locales[1], catalogo: { ...catalogo, servicios } } } };
    const filas = html(ListaCatalogo, lista(usar(PantallaAjustes, { ...props, estado }))).match(/<li.*?<\/li>/g) ?? [];
    expect(texto(filas.at(-1) ?? "")).toContain("No se ofrece");
    expect(texto(filas.at(-1) ?? "")).toContain("Tradicional");
    expect(filas.filter((f) => f.includes("No se ofrece"))).toHaveLength(1);
  });
});

describe("Ajustes: «Local» y «Mensajes» guardan todo junto (S13)", () => {
  const e = vacio();
  it("Local: manda un pedido por cada cosa que cambió, solo con lo que cambió (QA total, S21)", () => {
    const aplicar = vi.fn(() => null);
    const { lugares } = e.locales[1];
    usar(AjustesLocal, { estado: e, local: 1 as const, aplicar }, escribir("local-lugares", "6"), escribir("local-minutos", "20"), (x) => tocar(x, "Lunes"), enviar);
    expect(lugares).not.toBe(6);
    expect((aplicar.mock.calls as unknown[][])[0][0]).toEqual([
      { tipo: "editarHorario", datos: { local: 1, datos: { lugares: "6", dias: { 1: false } } } },
      { tipo: "editarMinutosSecado", datos: { local: 1, minutos: "20" } },
    ]);
  });
  it("Local: el error queda en su campo y no se pierde lo escrito", () => {
    const x = usar(AjustesLocal, { estado: e, local: 1 as const, aplicar: (p) => erroresDe(e, p) }, escribir("local-secado", "0"), enviar);
    const campo = buscarNodo(x, (n) => n.props.id === "local-secado").props;
    expect([campo.valor, campo.error]).toEqual(["0", "Poné cuántos autos entran en secado, de 1 a 20."]);
  });
  it("Mensajes: nombre del negocio y días de la cera, juntos", () => {
    const aplicar = vi.fn(() => null);
    usar(AjustesMensajes, { estado: e, local: 1 as const, aplicar }, escribir("nombre-negocio", "Lavadero Sierras"), escribir("dias-cera", "45"), enviar);
    expect((aplicar.mock.calls as unknown[][])[0][0]).toEqual([
      { tipo: "editarNegocio", datos: { texto: "Lavadero Sierras" } },
      { tipo: "editarDiasCera", datos: { local: 1, texto: "45" } },
    ]);
  });
  it("si uno está mal, no se manda ninguno y se saca la confirmación anterior", () => {
    const hacer = vi.fn();
    const limpiarNovedad = vi.fn();
    const props = { estado: e, local: 1 as const, hacer, cambiarClave: nada, limpiarNovedad };
    usar(PantallaAjustes, props, (x) =>
      (buscarNodo(x, (n) => "aplicar" in n.props).props.aplicar as (p: unknown, t: string) => unknown)(
        [{ tipo: "editarNegocio", datos: { texto: "Sierras" } }, { tipo: "editarDiasCera", datos: { local: 1, texto: "1" } }],
        "Guardado.",
      ));
    expect([hacer.mock.calls.length, limpiarNovedad.mock.calls.length]).toEqual([0, 1]);
  });
});

describe("otro equipo cambia algo con el borrador abierto (S13, S14)", () => {
  const con = (e: Estado, c: object): Estado => ({ ...e, locales: { ...e.locales, 1: { ...e.locales[1], ...c } } });
  it("los días: no reabre el que cerró el otro", () => {
    const e = vacio();
    const aplicar = vi.fn<(x: unknown, y?: unknown) => null>(() => null);
    const p = { estado: e, local: 1 as const, aplicar };
    usar(AjustesLocal, p, (x) => tocar(x, "Lunes"), () => { p.estado = con(e, { horario: { ...e.locales[1].horario, cerrados: [0, 2] } }); }, enviar);
    expect(aplicar.mock.calls[0][0]).toEqual([{ tipo: "editarHorario", datos: { local: 1, datos: { dias: { 1: false } } } }]);
  });
  it("volver al valor guardado no cuenta como cambio, y un espacio al final se puede escribir", () => {
    const e = vacio();
    const aplicar = vi.fn<(x: unknown, y?: unknown) => null>(() => null);
    const p = { estado: e, local: 1 as const, aplicar };
    usar(AjustesMensajes, p, escribir("dias-cera", "45"), escribir("dias-cera", String(e.locales[1].diasCera)),
      () => { p.estado = con(e, { diasCera: 90 }); }, escribir("nombre-negocio", "Otro"), enviar);
    expect(aplicar.mock.calls[0][0]).toEqual([{ tipo: "editarNegocio", datos: { texto: "Otro" } }]);
    const fin = usar(AjustesMensajes, { estado: e, local: 1 as const, aplicar }, escribir("nombre-negocio", `${e.negocio} `));
    expect(buscarNodo(fin, (n) => n.props.id === "nombre-negocio").props.valor).toBe(`${e.negocio} `);
  });
  it("«Volver al original» no reenvía el aviso si después lo cambia otro", () => {
    const e = con(vacio(), { avisoListo: "Listo {patente}" });
    const aplicar = vi.fn<(x: unknown, y?: unknown) => null>(() => null);
    const p = { estado: e, local: 1 as const, aplicar };
    usar(AjustesMensajes, p, (x) => tocar(x, "Volver al original"), () => { p.estado = con(e, { avisoListo: "Ya está {patente}" }); }, escribir("dias-cera", "45"), enviar);
    expect(aplicar.mock.calls[1][0]).toEqual([{ tipo: "editarDiasCera", datos: { local: 1, texto: "45" } }]);
  });
  it("el catálogo no pisa el precio nuevo", () => {
    const s = vacio().locales[1].catalogo.servicios[0];
    const guardar = vi.fn<(x: unknown, y?: unknown) => null>(() => null);
    const p = { prefijo: "s", item: s, conDescripcion: true, boton: "Guardar cambios", guardar, cerrar: nada };
    usar(FormularioCatalogo, p, escribir("s-nombre", "Otro"), () => { p.item = { ...s, precio: 99000 }; }, enviar);
    expect(guardar.mock.calls[0][0]).toMatchObject({ nombre: "Otro", precio: "99.000" });
  });
});
