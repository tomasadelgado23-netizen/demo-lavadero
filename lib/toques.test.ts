// QA final, S3 y S4: un doble toque no pasa dos autos ni abre y cierra la pregunta de «Listo».
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { MediosDePago } from "@/components/MediosDePago";
import { PanelAvisar } from "@/components/PanelAvisar";
import { BotonDelAuto } from "@/components/TarjetaDelAuto";
import { useHojaDelAuto } from "@/components/HojaDelAuto";
import { cargarAuto, pasarASecado } from "./acciones";
import { vacio } from "./pruebas/locales";
import { hayBoton, tocar, usar } from "./pruebas/tocar";
import { crearFreno, crearToques } from "./toques";
import type { Estado, Lavado } from "./tipos";

// «Listo y avisar» y los avisos abren WhatsApp en el mismo toque: acá no hay navegador.
beforeAll(() => void vi.stubGlobal("window", { open: () => ({}) }));
afterAll(() => void vi.unstubAllGlobals());

/** Cada prueba, un minuto después de la anterior: la pausa es de toda la pantalla. */
let reloj = 0;
const inicio = () => (reloj += 60_000);

function con(cantidad: number, cambio: object = {}) {
  let e: Estado = vacio();
  for (let i = 0; i < cantidad; i++) {
    const r = cargarAuto(e, { patente: `AB${100 + i}CD`, telefono: `351555000${i}`, servicio: "tradicional", local: 1, nombre: "Rita", salida: "00:10", ...cambio });
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    e = r.estado;
  }
  return e;
}
describe("pausas contra el doble toque", () => {
  it("después de una acción, 700 ms sin tomar toques; después, sí", () => {
    const t = crearToques();
    expect(t.accion(0)).toBe(true);
    expect(t.accion(699)).toBe(false);
    expect(t.abrir(699)).toBe(false);
    // El toque ignorado no alarga la pausa.
    expect(t.accion(700)).toBe(true);
  });
  it("después de abrir o cerrar la pregunta, 400 ms", () => {
    const t = crearToques();
    expect(t.abrir(0)).toBe(true);
    expect(t.abrir(399)).toBe(false);
    expect(t.accion(399)).toBe(false);
    expect(t.abrir(400)).toBe(true);
  });
});

describe("«A secado» (S3)", () => {
  it("el segundo toque, que le cae a la tarjeta de abajo, no pasa ese auto ni dice nada", () => {
    const [a, b] = con(2).lavados;
    const hacer = vi.fn();
    const t = inicio();
    const toque = (lavado: Lavado, cuando: number) => usar(BotonDelAuto, { lavado, estado: con(2), hacer, abrir: () => {} }, (x) => tocar(x, "A secado", cuando));
    toque(a, t);
    toque(b, t + 150);
    expect(hacer).toHaveBeenCalledTimes(1);
    expect(hacer.mock.calls[0][0]).toEqual({ tipo: "pasarASecado", datos: { lavadoId: a.id } });
    toque(b, t + 800);
    expect(hacer).toHaveBeenCalledTimes(2);
  });
});

describe("«Listo» (S3 y S4)", () => {
  const secando = () => {
    const e = con(2);
    return e.lavados.reduce((x, l) => pasarASecado(x, l.id), e);
  };
  it("abrir la hoja pausa: el segundo toque no hace lo que aparece en ese lugar", () => {
    const estado = secando();
    const [a] = estado.lavados;
    const hacer = vi.fn();
    const t = inicio();
    let abrir!: ReturnType<typeof useHojaDelAuto>["abrir"];
    const Hoja = () => {
      abrir = useHojaDelAuto(estado).abrir;
      return null;
    };
    usar(Hoja, {}, () => abrir({ timeStamp: t }, a, "aviso"));
    const toque = (cuando: number) => usar(PanelAvisar, { lavado: a, estado, hacer }, (x) => tocar(x, "Listo y avisar", cuando));
    toque(t + 150);
    expect(hacer).not.toHaveBeenCalled();
    toque(t + 450);
    expect(hacer).toHaveBeenCalledTimes(1);
  });
  it.each([["Listo y avisar", true], ["Listo sin avisar", false]] as const)("después de «%s», el toque de más no pasa ni abre el auto que sube", (texto, avisar) => {
    const estado = secando();
    const [a, b] = estado.lavados;
    const hacer = vi.fn();
    const t = inicio();
    const toque = (cuando: number) => usar(PanelAvisar, { lavado: a, estado, hacer }, (x) => tocar(x, texto, cuando));
    toque(t);
    toque(t + 100);
    expect(hacer).toHaveBeenCalledTimes(1);
    expect(hacer.mock.calls[0][0]).toEqual({ tipo: "marcarListo", datos: { lavadoId: a.id, avisar } });
    let vista: unknown;
    const Hoja = () => {
      const h = useHojaDelAuto(estado);
      vista = h.vista;
      return BotonDelAuto({ lavado: b, estado, hacer, abrir: h.abrir });
    };
    usar(Hoja, {}, (x) => tocar(x, "Listo", t + 200));
    expect(vista).toBeNull();
    usar(Hoja, {}, (x) => tocar(x, "Listo", t + 900));
    expect(vista).toMatchObject({ paso: "aviso", lavado: { id: b.id } });
  });
});

it("«Transferencia» sin cuentas pregunta antes, y el doble toque no cobra", () => {
  const alCobrar = vi.fn();
  const props = { id: "m", patente: "AB100CD", alCobrar, cuentas: [] };
  const t = inicio();
  const quedo = usar(MediosDePago, props, (x) => tocar(x, "Transferencia", t), (x) => tocar(x, "Cobrar igual", t + 150));
  expect(alCobrar).not.toHaveBeenCalled();
  expect(hayBoton(quedo, "Cobrar igual")).toBe(true);
  usar(MediosDePago, props, (x) => tocar(x, "Transferencia", t), (x) => tocar(x, "Cobrar igual", t + 500));
  expect(alCobrar.mock.calls.map((c) => c.slice(1))).toEqual([["transferencia"]]);
});

describe("crearFreno: una sola protección para toda la app", () => {
  /** Un botón de mentira: lo que se toca adentro lleva a él. */
  const cosa = (control?: object) => {
    const x: { closest: () => unknown; contains: (o: unknown) => boolean; control?: object } = { closest: () => x, contains: (o) => o === x, control };
    return x;
  };
  const clic = (timeStamp: number, target: unknown, cambio: object = {}) => ({ timeStamp, target: target as EventTarget, detail: 1, clientX: 100, clientY: 100, preventDefault: vi.fn(), stopPropagation: vi.fn(), ...cambio });
  const pasa = (c: ReturnType<typeof clic>, freno: (c: never) => void) => {
    freno(c as never);
    expect(c.preventDefault.mock.calls.length).toBe(c.stopPropagation.mock.calls.length);
    return c.preventDefault.mock.calls.length === 0;
  };
  it("dentro de una pausa no llega a ningún botón; después, sí; el teclado pasa siempre", () => {
    const t = crearToques();
    const freno = crearFreno(t);
    const x = cosa();
    expect(pasa(clic(0, x), freno)).toBe(true);
    t.abrir(0);
    expect(pasa(clic(200, x), freno)).toBe(false);
    expect(pasa(clic(200, x, { detail: 0 }), freno)).toBe(true);
    expect(pasa(clic(650, x), freno)).toBe(true);
  });
  it("si la pantalla cambió, el segundo toque en el mismo lugar no le da al botón nuevo", () => {
    const fila = cosa();
    const promos = cosa();
    const freno = crearFreno(crearToques());
    expect([pasa(clic(0, fila), freno), pasa(clic(200, promos, { clientX: 108 }), freno), pasa(clic(1200, promos), freno)]).toEqual([true, false, true]);
    // Tres toques seguidos.
    expect([pasa(clic(5000, fila), freno), pasa(clic(5200, promos), freno), pasa(clic(5400, promos), freno)]).toEqual([true, false, false]);
  });
  it("no frena el mismo botón, otro lugar, ni el clic que el rótulo le pasa a su campo", () => {
    const freno = crearFreno(crearToques());
    const [a, b, campo] = [cosa(), cosa(), cosa()];
    const rotulo = cosa(campo);
    expect([pasa(clic(0, a), freno), pasa(clic(150, a), freno), pasa(clic(300, b, { clientX: 220 }), freno)]).toEqual([true, true, true]);
    expect([pasa(clic(1000, rotulo), freno), pasa(clic(1001, campo), freno)]).toEqual([true, true]);
  });
  it("la app lo engancha antes que cualquier botón, y la hoja avisa al abrirse", () => {
    expect(readFileSync("components/App.tsx", "utf8")).toContain('window.addEventListener("click", frenar, true)');
    expect(readFileSync("components/HojaCarga.tsx", "utf8")).toMatch(/showModal\(\);[\s\S]{0,200}toques\.abrir\(performance\.now\(\)\)/);
  });
});
