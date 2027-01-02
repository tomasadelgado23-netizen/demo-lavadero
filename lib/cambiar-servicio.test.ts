// Reunión en Alvear: «lo coloqué en detailing y lo quiero pasar a lavado normal, ¿cómo hago? no se puede».
// «⋯ Corregir» → «Cambiar servicio»: otro servicio y adicionales, el importe de nuevo y, si cruza
// entre Detailing y el lavado, el auto pasa al tablero que corresponde.
import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CambiarServicio } from "@/components/AccionesDelAuto";
import { CampoHoraSalida } from "@/components/DatosOpcionalesAuto";
import { ERROR_HORA_OBLIGATORIA } from "./estimacion";
import { cargarAuto, cobrar, crearPromo, ofrecerAdicional, pasarASecado, type DatosAuto } from "./acciones";
import { secarYListo } from "./pruebas/listo";
import { anularLavado } from "./acciones/anular";
import { textoCambioServicio } from "./acciones/cambiar-servicio";
import { pesos } from "./formato";
import { aplicar, intentar, type Comando } from "./comandos";
import { SERVICIO_DETAILING, detailingEn, esperandoDetailing } from "./detailing";
import { esperandoEn, estadoDe, lavandoEn, lugaresLibres } from "./lugares";
import { CATALOGO_INICIAL, precioCon } from "./negocio";
import { vacio } from "./pruebas/locales";
import { formaValida } from "./servidor/forma";
import { DE_OTRO_LOCAL, autorizar } from "./servidor/permisos";
import type { Estado, Lavado } from "./tipos";

/*
 * Sin DOM: para tocar botones, `CambiarServicio` se llama como función con un
 * `useState` a mano (`manual.activo`); fuera de eso, el de React de siempre.
 */
const manual = vi.hoisted(() => ({ activo: false, valores: [] as unknown[], i: 0 }));
vi.mock("react", async (original) => {
  const real = await original<typeof import("react")>();
  const useState = (inicial: unknown) => {
    if (!manual.activo) return real.useState(inicial);
    const i = manual.i++;
    if (!(i in manual.valores)) manual.valores[i] = typeof inicial === "function" ? (inicial as () => unknown)() : inicial;
    const poner = (v: unknown) => void (manual.valores[i] = typeof v === "function" ? (v as (x: unknown) => unknown)(manual.valores[i]) : v);
    return [manual.valores[i], poner];
  };
  return { ...real, useState };
});

/** Los elementos de un árbol ya armado (sin renderizar los componentes de adentro). */
function elementos(nodo: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(nodo)) return nodo.flatMap(elementos);
  if (!isValidElement(nodo)) return [];
  const el = nodo as ReactElement<{ children?: ReactNode }>;
  return [el as ReactElement<Record<string, unknown>>, ...elementos(el.props.children)];
}
const texto = (x: unknown): string =>
  typeof x === "string" || typeof x === "number" ? String(x) : Array.isArray(x) ? x.map(texto).join("") : isValidElement(x) ? texto((x.props as { children?: unknown }).children) : "";
const boton = (arbol: ReactNode, nombre: string) => {
  const b = elementos(arbol).find((e) => e.type === "button" && texto(e.props.children) === nombre);
  if (!b) throw new Error(`Sin botón «${nombre}»`);
  return b.props as { onClick: () => void; disabled?: boolean };
};

let k = 0;
function cargado(e: Estado, cambio: Partial<DatosAuto> = {}) {
  const i = k++;
  const r = cargarAuto(e, {
    patente: `AC${String(100 + i).padStart(3, "0")}SV`, telefono: `35155541${String(i % 100).padStart(2, "0")}`,
    servicio: "tradicional", local: 1, nombre: `Cliente ${i}`, ...cambio,
  });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, l: r.estado.lavados.at(-1) as Lavado };
}
let n = 0;
const cambiar = (l: Lavado, servicio: string, extras: string[] = []): Comando =>
  ({ id: `cs${++n}`, tipo: "cambiarServicio", datos: { lavadoId: l.id, servicio, extras }, hora: 0, local: l.local }) as Comando;
const hecho = (e: Estado, c: Comando) => {
  const r = intentar(e, { ...c, hora: e.ahora });
  if (!r.ok) throw new Error(r.motivo);
  return r.estado;
};
const de = (e: Estado, id: string) => e.lavados.find((l) => l.id === id)!;
const ids = (ls: Lavado[]) => ls.map((l) => l.id);
const precio = (servicio: string, extras: string[] = [], descuento: number | null = null) => precioCon(CATALOGO_INICIAL, servicio, extras, descuento);

describe("cambiar el servicio de un auto cargado", () => {
  it("en el mismo tablero: cambia servicio, adicionales e importe, y sigue en su etapa", () => {
    const { e, l } = cargado(vacio());
    const x = hecho(e, cambiar(l, "premium", ["motor"]));
    expect(de(x, l.id)).toMatchObject({ servicio: "premium", extras: ["motor"], importe: precio("premium", ["motor"]) });
    expect(estadoDe(de(x, l.id))).toBe("lavando");
    expect(ids(lavandoEn(x, 1))).toEqual([l.id]);
  });

  it("un auto ya listo que sigue en el mismo tablero se queda listo", () => {
    const { e, l } = cargado(vacio());
    const x = hecho(secarYListo(e, l.id, false), cambiar(l, "intermedio"));
    expect(estadoDe(de(x, l.id))).toBe("listo");
    expect(de(x, l.id).importe).toBe(precio("intermedio"));
  });

  it("guarda el mismo descuento que tuvo al cargarlo", () => {
    const conPromo = crearPromo(vacio(), 1, { tipo: "unDia", dia: Date.UTC(2026, 11, 8), descuento: 20 }, "p1");
    if (!conPromo.ok) throw new Error("sin promo");
    const { e, l } = cargado(conPromo.estado);
    expect(l.importe).toBe(precio("tradicional", [], 20));
    expect(de(hecho(e, cambiar(l, "premium")), l.id).importe).toBe(precio("premium", [], 20));
  });

  it("de Detailing a un lavado con lugar: pasa a Lavando y entra el que esperaba en Detailing", () => {
    const uno = cargado(vacio(), { servicio: SERVICIO_DETAILING });
    const dos = cargado(uno.e, { servicio: SERVICIO_DETAILING });
    expect(ids(esperandoDetailing(dos.e, 1))).toEqual([dos.l.id]);
    const x = hecho(dos.e, cambiar(uno.l, "tradicional"));
    const movido = de(x, uno.l.id);
    expect(movido.detailing).toBeUndefined();
    expect(movido.importe).toBe(precio("tradicional"));
    expect(ids(lavandoEn(x, 1))).toEqual([uno.l.id]);
    expect(ids(detailingEn(x, 1))).toEqual([dos.l.id]);
    expect(esperandoDetailing(x, 1)).toEqual([]);
  });

  it("de Detailing a un lavado sin lugar: queda En espera, y la confirmación lo dice así", () => {
    let e = vacio();
    for (let i = 0; i < 3; i++) e = cargado(e).e;
    expect(lugaresLibres(e, 1)).toBe(0);
    const d = cargado(e, { servicio: SERVICIO_DETAILING });
    const x = hecho(d.e, cambiar(d.l, "tradicional"));
    expect(ids(esperandoEn(x, 1))).toEqual([d.l.id]);
    expect(detailingEn(x, 1)).toEqual([]);
    expect(textoCambioServicio(d.e, x, d.l.id)).toBe(`${d.l.patente}: ahora Tradicional, ${pesos(precio("tradicional"))}. Quedó en espera.`);
  });

  it("de un lavado a Detailing: entra si hay cupo (y en Lavando entra el que esperaba); si no, espera en Detailing", () => {
    let e = vacio();
    const primero = cargado(e);
    e = cargado(cargado(primero.e).e).e;
    const espera = cargado(e);
    expect(ids(esperandoEn(espera.e, 1))).toEqual([espera.l.id]);
    const x = hecho(espera.e, cambiar(primero.l, SERVICIO_DETAILING));
    expect(de(x, primero.l.id)).toMatchObject({ detailing: true, importe: precio(SERVICIO_DETAILING) });
    expect(ids(detailingEn(x, 1))).toEqual([primero.l.id]);
    expect(ids(lavandoEn(x, 1))).toContain(espera.l.id);
    expect(esperandoEn(x, 1)).toEqual([]);

    const otro = cargado(x);
    const y = hecho(otro.e, cambiar(otro.l, SERVICIO_DETAILING));
    expect(ids(esperandoDetailing(y, 1))).toEqual([otro.l.id]);
  });

  it("de Secado a Detailing deja el secado", () => {
    const { e, l } = cargado(vacio());
    const x = hecho(pasarASecado(e, l.id), cambiar(l, SERVICIO_DETAILING));
    expect(de(x, l.id).secado).toBeUndefined();
    expect(ids(detailingEn(x, 1))).toEqual([l.id]);
  });

  it.each([
    ["cobrado", (e: Estado, l: Lavado) => cobrar(secarYListo(e, l.id, false), l.id, "efectivo"), "premium", "Primero deshacé el cobro."],
    ["listo y cambia de tablero", (e: Estado, l: Lavado) => secarYListo(e, l.id, false), SERVICIO_DETAILING, "Volvelo a una etapa anterior primero."],
    ["con un servicio que no se ofrece", (e: Estado) => e, "noExiste", "Ese servicio no se ofrece en Local 1."],
  ])("%s: no se cambia, dice por qué y el estado queda igual", (_caso, preparar, servicio, motivo) => {
    const { e, l } = cargado(vacio());
    const antes = preparar(e, l);
    const c = cambiar(l, servicio);
    expect(intentar(antes, c)).toEqual({ ok: false, motivo });
    expect(aplicar(antes, c)).toBe(antes);
  });

  it("guarda el descuento de la carga de 1 a 99 %: tradicional + chasis → premium + chasis", () => {
    for (let d = 1; d <= 99; d++) {
      const { e, l } = cargado(vacio(), { extras: ["chasis"] });
      const conDescuento = { ...l, importe: precio("tradicional", ["chasis"], d) };
      const antes = { ...e, lavados: e.lavados.map((x) => (x.id === l.id ? conDescuento : x)) };
      expect([d, de(hecho(antes, cambiar(l, "premium", ["chasis"])), l.id).importe]).toEqual([d, precio("premium", ["chasis"], d)]);
    }
  });

  it("un adicional que no se ofrece no entra", () => {
    const { e, l } = cargado(vacio());
    expect(intentar(e, cambiar(l, "premium", ["nada"]))).toEqual({ ok: false, motivo: "Ese adicional no se ofrece en Local 1." });
  });

  it("un lavado anulado ya no se cambia", () => {
    const { e, l } = cargado(vacio());
    const r = anularLavado(e, l.id);
    if (!r.ok) throw new Error("no anuló");
    expect(aplicar(r.estado, cambiar(l, "premium"))).toBe(r.estado);
  });

  it("lo cambia el encargado de ese local o el dueño; la forma se revisa", () => {
    const { e, l } = cargado(vacio());
    const c = cambiar(l, "premium");
    expect(autorizar("dueno", e, c)).toBeNull();
    expect(autorizar(1, e, c)).toBeNull();
    expect(autorizar(2, e, c)).toBe(DE_OTRO_LOCAL);
    expect(formaValida("cambiarServicio", { lavadoId: l.id, servicio: "premium", extras: [] })).toBe(true);
    expect(formaValida("cambiarServicio", { lavadoId: l.id, servicio: "premium" })).toBe(false);
    expect(formaValida("cambiarServicio", { lavadoId: l.id, servicio: "premium", extras: [], local: 1 })).toBe(false);
  });
});

describe("«⋯ Corregir» → «Cambiar servicio»", () => {
  const html = (e: Estado, l: Lavado) =>
    renderToStaticMarkup(createElement(CambiarServicio, { lavado: l, estado: e, hacer: () => {}, cerrar: () => {} }));

  it("muestra los servicios y adicionales que se ofrecen, el total de hoy y Guardar/Cancelar", () => {
    const { e, l } = cargado(vacio(), { servicio: SERVICIO_DETAILING });
    const h = html(e, l);
    for (const s of CATALOGO_INICIAL.servicios) expect(h).toContain(`>${s.nombre}<`);
    for (const x of CATALOGO_INICIAL.extras) expect(h).toContain(`>${x.nombre}<`);
    expect(h).toContain('aria-pressed="true"');
    expect(h).toContain(pesos(precio(SERVICIO_DETAILING)));
    expect(h).toContain(">Guardar cambios<");
    expect(h).toContain(">Cancelar<");
  });

  it("después de guardar dice qué quedó y adónde fue el auto", () => {
    const { e, l } = cargado(vacio(), { servicio: SERVICIO_DETAILING });
    const x = hecho(e, cambiar(l, "tradicional", ["motor"]));
    expect(textoCambioServicio(e, x, l.id)).toBe(`${l.patente}: ahora Tradicional + motor, ${pesos(precio("tradicional", ["motor"]))}. Pasó a Lavando.`);
    const mismo = hecho(x, cambiar(l, "premium"));
    expect(textoCambioServicio(x, mismo, l.id)).toBe(`${l.patente}: ahora Premium, ${pesos(precio("premium"))}.`);
  });
  it("un adicional del auto que ya no se ofrece: arranca con él, lo avisa y queda en el total (qa-3112, S5)", () => {
    const { e, l } = cargado(vacio(), { extras: ["chasis", "motor"] });
    const r = ofrecerAdicional(e, 1, "chasis", false);
    if (!r.ok) throw new Error("no dejó de ofrecerlo");
    const h = html(r.estado, l);
    expect(h).toMatch(/aria-pressed="true"[^>]*>Chasis</);
    expect(h).toContain("Ya no se ofrece: Chasis. Podés dejarlo; si lo sacás, no se vuelve a poner.");
    expect(h).toMatch(/aria-pressed="true"[^>]*>Motor</);
    expect(h).toMatch(/disabled=""[^>]*>Guardar cambios</);
    expect(h).toContain(pesos(precio("tradicional", ["chasis", "motor"])));
  });

  it("de Detailing a lavado, Guardar sin hora no hace nada y pide la hora; con hora, guarda con su salida", () => {
    const { e, l } = cargado(vacio(), { servicio: SERVICIO_DETAILING });
    const hacer = vi.fn();
    const cerrar = vi.fn();
    manual.activo = true;
    manual.valores = [];
    try {
      const armar = () => {
        manual.i = 0;
        return CambiarServicio({ lavado: l, estado: e, hacer, cerrar });
      };
      boton(armar(), "Tradicional").onClick();
      const sinHora = armar();
      expect(boton(sinHora, "Guardar cambios").disabled).toBe(false);
      boton(sinHora, "Guardar cambios").onClick();
      expect(hacer).not.toHaveBeenCalled();
      expect(cerrar).not.toHaveBeenCalled();
      const elCampo = () => elementos(armar()).find((x) => x.type === CampoHoraSalida)!;
      const campo = () => elCampo().props as { error?: string; setSalida: (v: string) => void };
      expect(campo().error).toBe(ERROR_HORA_OBLIGATORIA);
      const el = elCampo();
      manual.activo = false;
      expect(renderToStaticMarkup(el)).toContain(ERROR_HORA_OBLIGATORIA.replaceAll('"', "&quot;"));
      manual.activo = true;

      campo().setSalida("18:30");
      boton(armar(), "Guardar cambios").onClick();
      expect(hacer).toHaveBeenCalledTimes(1);
      expect(hacer.mock.calls[0][0]).toEqual({ tipo: "cambiarServicio", datos: { lavadoId: l.id, servicio: "tradicional", extras: [], salida: "18:30", colaManual: true } });
      expect(cerrar).toHaveBeenCalledTimes(1);
    } finally {
      manual.activo = false;
    }
  });

  it("con todos sus adicionales ofrecidos, sin cambios Guardar sigue deshabilitado y no hay aviso", () => {
    const { e, l } = cargado(vacio(), { extras: ["motor"] });
    const h = html(e, l);
    expect(h).toMatch(/disabled=""[^>]*>Guardar cambios</);
    expect(h).not.toContain("Ya no se ofrece");
  });
});
