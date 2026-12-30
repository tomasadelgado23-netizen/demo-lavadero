import { describe, expect, it, vi } from "vitest";
import { moverConFlechas, zonaQueSeBaja } from "./flechas";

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
