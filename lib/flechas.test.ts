import { describe, expect, it, vi } from "vitest";
import { BotonesDeBajar } from "@/components/FlechasDeBajar";
import { bajarDeAPantalla, lugarDeLasFlechas, moverConFlechas, zonaQueSeBaja } from "./flechas";
import { buscarNodo } from "./pruebas/tocar";

const zona = (alto = 700) => ({ scrollHeight: alto, clientHeight: 400, scrollBy: vi.fn() });
const tecla = (key: string, mas: object = {}, loUsa = false) => ({
  key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, defaultPrevented: false,
  target: { closest: () => (loUsa ? {} : null) } as unknown as EventTarget, preventDefault: vi.fn(), ...mas,
});

describe("las flechas del teclado bajan la hoja", () => {
  it.each([["ArrowDown", 80], ["ArrowUp", -80], ["PageDown", 340], ["PageUp", -340]])("%s", (key, top) => {
    const z = zona();
    const ev = tecla(key);
    moverConFlechas(ev, z);
    expect(z.scrollBy).toHaveBeenCalledWith({ top });
    expect(ev.preventDefault).toHaveBeenCalled();
  });
  it.each<[string, ReturnType<typeof tecla>, ReturnType<typeof zona> | null]>([
    ["otra tecla", tecla("ArrowRight"), zona()],
    ["en un texto largo o la hora", tecla("ArrowDown", {}, true), zona()],
    ["con Ctrl", tecla("ArrowDown", { ctrlKey: true }), zona()],
    ["si un menú ya la usó", tecla("ArrowDown", { defaultPrevented: true }), zona()],
    ["si entra todo", tecla("ArrowDown"), zona(400)],
    ["sin nada para bajar", tecla("ArrowDown"), null],
  ])("no toca nada: %s", (_, ev, z) => {
    moverConFlechas(ev, z);
    expect(ev.preventDefault).not.toHaveBeenCalled();
    if (z) expect(z.scrollBy).not.toHaveBeenCalled();
  });
  it("con una hoja abierta baja la hoja y no lo de atrás", () => {
    const pedidos: string[] = [];
    const doc = (hoja: boolean) => ({ querySelector: (s: string) => (pedidos.push(s), s === "dialog[open]" && !hoja ? null : {}) }) as unknown as Document;
    zonaQueSeBaja(doc(true));
    zonaQueSeBaja(doc(false));
    expect(pedidos.filter((s) => s !== "dialog[open]")).toEqual(["dialog[open] .barra-con-mouse", "main.barra-con-mouse, .barra-con-mouse"]);
  });
});

/** Tomás, 31/12: «no pueden bajar […] lo hacen con el pad. Deberían poder escrolear con flechitas». */
describe("los botones ▲ y ▼ al lado de lo que se baja", () => {
  const medida = (mas: object = {}) => ({ scrollHeight: 1200, clientHeight: 500, scrollTop: 0, offsetWidth: 844, clientWidth: 800, getBoundingClientRect: () => ({ top: 60, bottom: 560, right: 844 }), ...mas });
  it("van en el hueco de la barra, y cada uno se apaga en su punta", () => {
    expect(lugarDeLasFlechas(medida())).toEqual({ top: 60, bottom: 560, left: 800, ancho: 44, sube: false, baja: true });
    expect(lugarDeLasFlechas(medida({ scrollTop: 300 }))).toMatchObject({ sube: true, baja: true });
    // Ampliada, la última posición queda en fracciones.
    expect(lugarDeLasFlechas(medida({ scrollTop: 699.4 }))).toMatchObject({ sube: true, baja: false });
  });
  it("si entra todo, o con el dedo (sin barra), no están: taparían lo de abajo", () => {
    expect(lugarDeLasFlechas(medida({ scrollHeight: 500 }))).toBeNull();
    expect(lugarDeLasFlechas(medida({ clientWidth: 844 }))).toBeNull();
    expect(lugarDeLasFlechas(null)).toBeNull();
    // Tan baja que quedarían uno encima del otro.
    expect(lugarDeLasFlechas(medida({ clientHeight: 111 }))).toBeNull();
    expect(lugarDeLasFlechas(medida({ clientHeight: 112 }))).not.toBeNull();
  });
  it("cada toque baja o sube casi una pantalla", () => {
    const z = zona();
    bajarDeAPantalla(z, 1, false);
    bajarDeAPantalla(z, -1, true);
    expect(z.scrollBy.mock.calls).toEqual([[{ top: 320, behavior: "smooth" }], [{ top: -320, behavior: "auto" }]]);
  });
  it("«Bajar» y «Subir» mueven, no sacan el cursor del campo y no estorban al teclado", () => {
    const mover = vi.fn();
    const arbol = BotonesDeBajar({ lugar: { top: 60, bottom: 560, left: 800, ancho: 44, sube: false, baja: true }, mover });
    const de = (nombre: string) => buscarNodo(arbol, (n) => n.props["aria-label"] === nombre).props;
    (de("Bajar").onClick as () => void)();
    expect(mover.mock.calls).toEqual([[1]]);
    expect(de("Subir").disabled).toBe(true);
    const preventDefault = vi.fn();
    (de("Bajar").onMouseDown as (ev: unknown) => void)({ preventDefault });
    expect(preventDefault).toHaveBeenCalled();
    expect(de("Bajar").tabIndex).toBe(-1);
  });
});
