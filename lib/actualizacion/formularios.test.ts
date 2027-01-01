import { createElement, type ComponentProps, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AjustesCuentas } from "@/components/AjustesCuentas";
import { AjustesLocal } from "@/components/AjustesLocal";
import { AjustesMensajes } from "@/components/AjustesMensajes";
import { AjustesSeguimiento } from "@/components/AjustesSeguimiento";
import { AjustesUsuarios } from "@/components/AjustesUsuarios";
import { Secciones } from "@/components/App";
import { CambiarClave } from "@/components/CambiarClave";
import { FichaCliente } from "@/components/FichaCliente";
import { FormularioCatalogo } from "@/components/FilaCatalogo";
import { HojaCarga } from "@/components/HojaCarga";
import { Menu } from "@/components/Lateral";
import { MediosDePago } from "@/components/MediosDePago";
import { MenuDeFila } from "@/components/MenuDeFila";
import { PanelPromos } from "@/components/PanelPromos";
import { PantallaAjustes } from "@/components/PantallaAjustes";
import { efectoOcupado } from "@/components/usarOcupado";
import { useBorradorAuto, type BorradorAuto } from "@/components/usarBorradorAuto";
import type { Seccion } from "@/lib/acceso";
import { conCliente, nuevo, vacio } from "@/lib/pruebas/locales";
import { boton, buscarNodo, tocar, usar } from "@/lib/pruebas/tocar";
import { SERVICIO_DETAILING } from "@/lib/detailing";
import { ocupaciones, type Motivo } from "./ocupado";

/*
 * S2: cada formulario dice si tiene algo a medias. Sin DOM no corren los
 * efectos: se anota lo último que cada componente le pasó a `useOcupado`.
 */
const dicho = vi.hoisted(() => ({ ultimo: {} as Record<string, boolean>, alguna: new Set<string>() }));
vi.mock("@/components/usarOcupado", async (original) => ({
  ...(await original<typeof import("@/components/usarOcupado")>()),
  useOcupado: (motivo: string, activo: boolean) => {
    dicho.ultimo[motivo] = activo;
    if (activo) dicho.alguna.add(motivo);
  },
}));
const servidor = vi.hoisted(() => ({ respuestas: {} as Record<string, unknown> }));
vi.mock("@/lib/usuarios-cliente", () => {
  const contesta = (cual: string) => () => ({ then: (sigue: (r: unknown) => unknown) => (cual in servidor.respuestas ? sigue(servidor.respuestas[cual]) : undefined) });
  return Object.fromEntries(["traerUsuarios", "agregarUsuario", "cambiarRol", "restablecerClave", "darDeBaja", "cambiarMiClave"].map((f) => [f, contesta(f)]));
});

const nada = () => {};
const ocupada = (m: Motivo) => dicho.ultimo[m] ?? false;
type Paso = (x: ReactNode) => void;
const alCambiar = (id: string, valor: string): Paso => (x) => (buscarNodo(x, (n) => n.props.id === id).props.alCambiar as (v: string) => void)(valor);
const onChange = (id: string, valor: string): Paso => (x) => (buscarNodo(x, (n) => n.props.id === id).props.onChange as (ev: unknown) => void)({ target: { value: valor } });
const enviar = (x: ReactNode) => (buscarNodo(x, (n) => n.type === "form").props.onSubmit as (ev: unknown) => void)({ preventDefault: nada, timeStamp: (reloj += 60_000) });
let reloj = 0;

beforeEach(() => {
  dicho.ultimo = {};
  dicho.alguna.clear();
  servidor.respuestas = {};
  vi.stubGlobal("document", { getElementById: () => null });
  vi.stubGlobal("window", { open: () => ({}), confirm: () => true });
});
afterEach(() => vi.unstubAllGlobals());

it("`useOcupado` anota mientras está activo y suelta al dejar de estarlo o desmontarse", () => {
  expect(efectoOcupado("campos", false)).toBeUndefined();
  expect(ocupaciones.estado().ocupada).toBe("libre");
  const soltar = efectoOcupado("campos", true);
  expect(ocupaciones.estado().ocupada).toBe("aMedias");
  soltar?.();
  expect(ocupaciones.estado().ocupada).toBe("libre");
});

describe("el auto a medio cargar", () => {
  const estado = conCliente(vacio(), "c1", { 1: [3] }, { nota: "Rayón" });
  const conBorrador = (servicio: string | null, ...pasos: ((b: BorradorAuto) => void)[]) => {
    let b: BorradorAuto | null = null;
    const Prueba = () => {
      b = useBorradorAuto(estado, servicio);
      return null;
    };
    usar(Prueba, {}, ...pasos.map((p) => () => p(b as unknown as BorradorAuto)));
    return ocupada("auto");
  };
  it("vacío, o Detailing con su servicio de siempre, no ocupa", () => {
    expect(conBorrador(null)).toBe(false);
    expect(conBorrador(SERVICIO_DETAILING)).toBe(false);
  });
  it.each<[string, (b: BorradorAuto) => void]>([
    ["patente", (b) => b.escribirPatente("AB")],
    ["WhatsApp", (b) => b.escribirTelefono("351")],
    ["nombre", (b) => b.escribirNombre("Ri")],
    ["modelo", (b) => b.setModelo("Gol")],
    ["servicio", (b) => b.setServicio("premium")],
    ["hora", (b) => b.setSalida("18:00")],
    ["precio a mano", (b) => b.setTotal("25.000")],
    ["espera en el local", (b) => b.setEsperaEnLocal(true)],
    ["adicional", (b) => b.setExtras(["motor"])],
    ["nota", (b) => b.setNota("ojo")],
    ["nota de la visita", (b) => b.setNotaVisita("ojo")],
  ])("con %s ocupa, y vacío otra vez no", (_, paso) => {
    expect(conBorrador(null, paso)).toBe(true);
    expect(conBorrador(null, paso, (b) => b.vaciar())).toBe(false);
  });

  it("con la hoja cerrada y en otra sección, también", () => {
    let seccion: Seccion = "mostrador";
    const Prueba = () => Secciones({ seccion, estado, local: 1, rol: "dueno", hacer: nada, cambiarClave: nada, limpiarNovedad: nada });
    usar(Prueba, {}, (x) => {
      (buscarNodo(x, (n) => "borrador" in n.props).props.borrador as BorradorAuto).escribirPatente("AB 123");
      seccion = "clientes";
    }, () => dicho.alguna.clear());
    // Lo de la última vez que se dibujó, ya en Clientes.
    expect(dicho.alguna.has("auto")).toBe(true);
  });
});

describe("hojas, menús y cobros", () => {
  // Cargar auto, gasto, contar la caja, cobrado, el auto y cambiar la clave: todas son una `HojaCarga`.
  const hoja = (abierta: boolean) => renderToStaticMarkup(createElement(HojaCarga, { abierta, cerrar: nada, primerCampo: "#x" } as ComponentProps<typeof HojaCarga>));
  it("una hoja abierta ocupa; cerrada no", () => {
    hoja(false);
    expect(ocupada("hoja")).toBe(false);
    hoja(true);
    expect(ocupada("hoja")).toBe(true);
  });
  it("cambiar la clave mientras se manda", () => {
    vi.stubGlobal("FormData", class { get = () => "claveclave"; });
    usar(CambiarClave, { abierta: true, cerrar: nada });
    expect(ocupada("clave")).toBe(false);
    usar(CambiarClave, { abierta: true, cerrar: nada }, enviar);
    expect(ocupada("clave")).toBe(true);
  });
  it("los medios de pago a la vista (Caja o la hoja del auto)", () => {
    usar(MediosDePago, { id: "m", patente: "AB123CD", alCobrar: nada, cuentas: [] });
    expect(ocupada("cobro")).toBe(true);
  });
  it("«⋯» de una fila", () => {
    const props = { rotulo: "Opciones", opciones: [{ texto: "Deshacer", hacer: nada }] };
    usar(MenuDeFila, props);
    expect(ocupada("menu")).toBe(false);
    vi.stubGlobal("window", { innerHeight: 800 });
    usar(MenuDeFila, props, (x) =>
      (buscarNodo(x, (n) => n.props["aria-haspopup"] === "menu").props.onClick as (ev: unknown) => void)({ currentTarget: { getBoundingClientRect: () => ({ bottom: 0 }) } }));
    expect(ocupada("menu")).toBe(true);
  });
  it("el menú de la cuenta y el «⋯» del celular", () => {
    const a = (newState: string): Paso => (x) => (buscarNodo(x, (n) => n.props.popover === "auto").props.onToggle as (ev: unknown) => void)({ newState });
    const props = { id: "menu-cuenta", donde: "", children: null };
    usar(Menu, props, a("open"));
    expect(ocupada("menu")).toBe(true);
    usar(Menu, props, a("open"), a("closed"));
    expect(ocupada("menu")).toBe(false);
  });
});

describe("lo escrito sin guardar", () => {
  const estado = nuevo();
  const aplicar = () => null;
  const props = { estado, local: 1 as const, aplicar };
  it("Ajustes → Local", () => {
    usar(AjustesLocal, props);
    expect(ocupada("campos")).toBe(false);
    usar(AjustesLocal, props, alCambiar("local-nombre", "Alvear"));
    expect(ocupada("campos")).toBe(true);
    usar(AjustesLocal, props, alCambiar("local-nombre", "Alvear"), enviar);
    expect(ocupada("campos")).toBe(false);
  });
  it("Ajustes → Mensajes, también el aviso que se escribe sobre el globo", () => {
    usar(AjustesMensajes, props, alCambiar("aviso-listo", "Hola {patente}"));
    expect(ocupada("campos")).toBe(true);
  });
  it("Ajustes → Seguimiento", () => {
    usar(AjustesSeguimiento, { estado, local: 1 as const, hacer: nada, limpiarNovedad: nada }, onChange("seguimiento-textoPromo", "Volvé"));
    expect(ocupada("campos")).toBe(true);
  });
  it("un servicio o adicional", () => {
    const form = { prefijo: "s", item: null, conDescripcion: true, boton: "Agregar", guardar: () => null, cerrar: nada };
    usar(FormularioCatalogo, form);
    expect(ocupada("campos")).toBe(false);
    usar(FormularioCatalogo, form, alCambiar("s-nombre", "Motos"));
    expect(ocupada("campos")).toBe(true);
    // «Lugar en la lista» elegido y sin guardar.
    const lugar = { actual: "tradicional", otros: [{ id: "tradicional", nombre: "Tradicional" }] };
    usar(FormularioCatalogo, { ...form, lugar });
    expect(ocupada("campos")).toBe(false);
    usar(FormularioCatalogo, { ...form, lugar }, onChange("s-lugar", ""));
    expect(ocupada("campos")).toBe(true);
  });
  it("el formulario del catálogo abierto, aunque no se haya escrito", () => {
    const p = { estado, local: 1 as const, rol: "dueno" as const, hacer: nada, cambiarClave: nada, limpiarNovedad: nada };
    usar(PantallaAjustes, p);
    expect(ocupada("formulario")).toBe(false);
    usar(PantallaAjustes, p, (x) => tocar(x, "Agregar servicio", (reloj += 60_000)));
    expect(ocupada("formulario")).toBe(true);
  });
  it("la ficha del cliente", () => {
    const p = { estado, local: 1 as const, hacer: nada, cliente: estado.clientes[0], volver: nada };
    usar(FichaCliente, p);
    expect(ocupada("campos")).toBe(false);
    usar(FichaCliente, p, alCambiar("ficha-nombre", "Otra persona"));
    expect(ocupada("campos")).toBe(true);
  });
  it("Ajustes → Cuentas: la nueva y la que se edita", () => {
    const p = { estado: { ...estado, cuentas: ["Galicia"] }, hacer: nada, limpiarNovedad: nada };
    usar(AjustesCuentas, p);
    expect(ocupada("cuenta")).toBe(false);
    usar(AjustesCuentas, p, onChange("cuenta-nueva", "Naranja"));
    expect(ocupada("cuenta")).toBe(true);
    usar(AjustesCuentas, p, (x) => tocar(x, "Editar"));
    expect(ocupada("cuenta")).toBe(true);
    usar(AjustesCuentas, p, (x) => tocar(x, "Editar"), (x) => tocar(x, "Cancelar"));
    expect(ocupada("cuenta")).toBe(false);
  });
  it("Promos: el mensaje libre se perdería; una promo elegida solo espera", () => {
    const p = { estado, local: 1 as const, hacer: nada };
    const elegir = (nombre: string, valor: unknown): Paso => (x) => (buscarNodo(x, (n) => n.props.nombre === nombre).props.alCambiar as (v: unknown) => void)(valor);
    usar(PanelPromos, p);
    expect([ocupada("mensajeLibre"), ocupada("promo")]).toEqual([false, false]);
    usar(PanelPromos, p, elegir("promo-descuento", 50));
    expect([ocupada("mensajeLibre"), ocupada("promo")]).toEqual([false, true]);
    usar(PanelPromos, p, elegir("promo-tipo", "libre"), onChange("mensaje-libre", "{saludo} mañana abrimos"));
    expect(ocupada("mensajeLibre")).toBe(true);
  });
});

describe("Ajustes → Usuarios", () => {
  const p = { estado: nuevo(), cambiarClave: nada };
  const usuario = { id: "u1", nombre: "Rita", email: "rita@example.com", rol: 1 };
  const lista = { ok: true, datos: { usuarios: [usuario], yo: "yo" } };
  it("lo escrito en el alta", () => {
    usar(AjustesUsuarios, p);
    expect(ocupada("usuario")).toBe(false);
    for (const [id, valor] of [["usuario-nombre", "Rita"], ["usuario-email", "r"], ["usuario-rol", "2"]]) {
      usar(AjustesUsuarios, p, onChange(id, valor));
      expect(ocupada("usuario")).toBe(true);
    }
  });
  it("un pedido en camino: puede traer la clave que se ve una sola vez", () => {
    usar(AjustesUsuarios, p, enviar);
    expect(ocupada("usuario")).toBe(true);
  });
  it("la clave temporal a la vista, hasta «Listo, ya la pasé»", () => {
    servidor.respuestas = { traerUsuarios: lista, agregarUsuario: { ok: true, datos: { usuario, clave: "clave-ficticia" } } };
    usar(AjustesUsuarios, p, enviar);
    expect([ocupada("claveTemporal"), ocupada("usuario")]).toEqual([true, false]);
  });
  it("cambiándole el rol a otro", () => {
    servidor.respuestas = { traerUsuarios: lista, agregarUsuario: { ok: true, datos: { usuario, clave: "clave-ficticia" } } };
    usar(AjustesUsuarios, p, enviar, (x) => (boton(x, "Cambiar rol").props.onClick as () => void)());
    expect(ocupada("usuario")).toBe(true);
  });
});
