import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AjustesMensajes } from "@/components/AjustesMensajes";
import { EditorAviso } from "@/components/EditorAviso";
import { PanelAvisar } from "@/components/PanelAvisar";
import { patentesALaVista } from "@/components/PantallaClientes";
import { abrirWhatsApp } from "./abrir-whatsapp";
import { cargarAuto, pasarASecado } from "./acciones";
import { datosQueFaltan, leerAviso, partesDelAviso, type NodoDelAviso } from "./aviso-editable";
import { AVISO_LISTO_ORIGINAL } from "./negocio";
import { vacio } from "./pruebas/locales";
import { buscarNodo, tocar, usar } from "./pruebas/tocar";
import { crearToques, toques } from "./toques";

const txt = (t: string): NodoDelAviso => ({ nodeType: 3, nodeName: "#text", textContent: t, childNodes: [] });
const el = (nodeName: string, childNodes: NodoDelAviso[] = [], marca?: string): NodoDelAviso => ({ nodeType: 1, nodeName, textContent: null, childNodes, dataset: marca ? { marca } : {} });

describe("el aviso se escribe sobre el mensaje", () => {
  it("lo guardado se dibuja y se vuelve a leer igual, con los datos como bloques", () => {
    const partes = partesDelAviso(AVISO_LISTO_ORIGINAL);
    expect(partes.filter((p) => "marca" in p)).toEqual(["saludo", "patente", "negocio", "local", "trabajo", "precio"].map((marca) => ({ marca })));
    expect(leerAviso(el("DIV", partes.map((p) => ("marca" in p ? el("SPAN", [txt("ejemplo")], p.marca) : txt(p.texto)))))).toBe(AVISO_LISTO_ORIGINAL);
  });
  it("una marca que no existe es texto", () => {
    expect(partesDelAviso("Hola {nombre}")).toEqual([{ texto: "Hola " }, { texto: "{nombre}" }]);
  });
  it("lee los renglones como los deje el navegador", () => {
    expect(leerAviso(el("DIV", [txt("a\u00a0b"), el("DIV", [txt("c")]), el("DIV", [el("BR")]), txt("d")]))).toBe("a b\nc\n\nd");
    expect(leerAviso(el("DIV", [txt("a"), el("BR"), txt("b\nc")]))).toBe("a\nb\nc");
  });
  it("ofrece agregar solo lo que falta", () => {
    expect(datosQueFaltan(AVISO_LISTO_ORIGINAL)).toEqual([]);
    expect(datosQueFaltan("Listo {patente}, {precio}").map((d) => d.nombre)).toEqual(["Saludo", "Negocio", "Local", "Servicio"]);
  });
  it("Ajustes muestra el ejemplo de ese local y guarda lo escrito con sus marcas", () => {
    const aplicar = vi.fn<(x: unknown, y?: unknown) => null>(() => null);
    const editor = (x: Parameters<typeof buscarNodo>[0]) => buscarNodo(x, (n) => n.type === EditorAviso).props;
    const props = { estado: vacio(), local: 1 as const, aplicar };
    expect(editor(usar(AjustesMensajes, props)).datos).toMatchObject({ saludo: "¡Hola, Juan!", patente: "AB123CD", local: "Local 1", trabajo: "Premium" });
    usar(AjustesMensajes, props, (x) => (editor(x).alCambiar as (v: string) => void)("Listo {patente}"),
      (x) => (buscarNodo(x, (n) => n.type === "form").props.onSubmit as (ev: unknown) => void)({ preventDefault() {} }));
    expect(aplicar.mock.calls[0][0]).toEqual([{ tipo: "editarAvisoListo", datos: { local: 1, texto: "Listo {patente}" } }]);
  });
});

describe("«Listo y avisar» abre WhatsApp en el mismo toque", () => {
  const abrir = vi.fn();
  beforeEach(() => {
    abrir.mockReset();
    vi.stubGlobal("window", { open: abrir });
    vi.spyOn(toques, "accion").mockImplementation(crearToques().accion);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const enSecado = () => {
    const r = cargarAuto(vacio(), { patente: "AB123CD", telefono: "3515551234", nombre: "Rita", servicio: "premium", local: 1 });
    if (!r.ok) throw new Error("no cargó");
    const estado = pasarASecado(r.estado, r.estado.lavados[0].id);
    return { estado, lavado: estado.lavados[0] };
  };

  it("se abre con el mensaje de ese cliente y abajo no queda otro botón", () => {
    const ventana = { opener: {} as unknown };
    abrir.mockReturnValue(ventana);
    const hacer = vi.fn();
    const { estado, lavado } = enSecado();
    tocar(usar(PanelAvisar, { lavado, estado, hacer }), "Listo y avisar", 1000);
    expect(abrir).toHaveBeenCalledTimes(1);
    const enlace = new URL(abrir.mock.calls[0][0] as string);
    expect(enlace.searchParams.get("phone")).toBe("5493515551234");
    expect(enlace.searchParams.get("text")).toContain("¡Hola, Rita! 🚗 Tu auto AB123CD ya está listo.");
    expect(ventana.opener).toBeNull();
    expect(hacer.mock.calls[0]).toMatchObject([{ tipo: "marcarListo", datos: { lavadoId: lavado.id, avisar: true } }, { texto: "AB123CD listo." }]);
    expect(hacer.mock.calls[0][1].enlace).toBeUndefined();
  });
  it("si el navegador no lo deja abrir, queda el botón para no perder el aviso", () => {
    abrir.mockReturnValue(null);
    const hacer = vi.fn();
    const { estado, lavado } = enSecado();
    tocar(usar(PanelAvisar, { lavado, estado, hacer }), "Listo y avisar", 1000);
    expect(hacer.mock.calls[0][1]).toEqual({ texto: "AB123CD listo. Falta mandarle el mensaje.", enlace: abrir.mock.calls[0][0] });
  });
  it("sin teléfono no abre nada y lo dice", () => {
    expect(abrirWhatsApp(null, "AB123CD listo.")).toEqual({ texto: "AB123CD listo. No se abrió WhatsApp: falta el teléfono." });
    expect(abrir).not.toHaveBeenCalled();
  });
  it("«Listo sin avisar» no abre nada, y un doble toque avisa una sola vez", () => {
    abrir.mockReturnValue({});
    const hacer = vi.fn();
    const { estado, lavado } = enSecado();
    const x = usar(PanelAvisar, { lavado, estado, hacer });
    tocar(x, "Listo sin avisar", 1000);
    expect(abrir).not.toHaveBeenCalled();
    tocar(x, "Listo y avisar", 5000);
    tocar(x, "Listo y avisar", 5100);
    expect(abrir).toHaveBeenCalledTimes(1);
  });
});

describe("Clientes con más de dos autos", () => {
  const autos = ["AA720EY", "AC454NY", "AP343OR"];
  it("muestra dos; la que se busca, siempre", () => {
    expect(patentesALaVista(autos, "")).toEqual(["AA720EY", "AC454NY"]);
    expect(patentesALaVista(autos, "ap 343")).toEqual(["AP343OR", "AA720EY"]);
    expect(patentesALaVista(autos.slice(0, 2), "rita")).toEqual(["AA720EY", "AC454NY"]);
  });
});
