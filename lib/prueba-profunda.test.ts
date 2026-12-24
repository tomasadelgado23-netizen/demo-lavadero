// Prueba profunda (interno/qa/prueba-profunda/A.md y B.md): D1 en el equipo, DEF-B1, DEF-B2, DEF-B4 y los detalles de la carga.
import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CambiarServicio } from "@/components/AccionesDelAuto";
import { AutoAdentro } from "@/components/AutoAdentro";
import { CampoNombre } from "@/components/CampoNombre";
import { CampoHoraSalida } from "@/components/DatosOpcionalesAuto";
import { ListaSalidas } from "@/components/ListaSalidas";
import { PantallaDetailing } from "@/components/PantallaDetailing";
import { PestanasMostrador } from "@/components/PestanasMostrador";
import { cargarAuto, type DatosAuto } from "./acciones";
import { admitir, intentar, probar, type Comando } from "./comandos";
import { porCobrarDe } from "./consultas/caja";
import { SERVICIO_DETAILING } from "./detailing";
import { ERROR_HORA_OBLIGATORIA } from "./estimacion";
import { DIA, MINUTO, diaCorto, hora, inicioDelDia } from "./formato";
import { hojaDeCaja } from "./imprimir-caja";
import { pasarASecado } from "./etapas";
import { estadoDe, lavandoEn } from "./lugares";
import { secarYListo } from "./pruebas/listo";
import { vacio } from "./pruebas/locales";
import { ERROR_SALIDA } from "./salida";
import { formaValida } from "./servidor/forma";
import { textoDeConexion } from "./sincronizacion/conexion";
import { desfaseConServidor, estadoDelReloj } from "./sincronizacion/reloj";
import type { Estado, Lavado } from "./tipos";

let k = 0;
function cargado(e: Estado, cambio: Partial<DatosAuto> = {}) {
  const i = k++;
  const r = cargarAuto(e, {
    patente: `PP${String(100 + i).padStart(3, "0")}AA`, telefono: `35155542${String(i % 100).padStart(2, "0")}`,
    servicio: "tradicional", local: 1, nombre: `Cliente ${i}`, salida: "23:00", ...cambio,
  });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, l: r.estado.lavados.at(-1) as Lavado };
}
let n = 0;
const cambiar = (l: Lavado, datos: Record<string, unknown>): Comando =>
  ({ id: `pp${++n}`, tipo: "cambiarServicio", datos: { lavadoId: l.id, extras: [], ...datos }, hora: 0, local: l.local }) as unknown as Comando;
const de = (e: Estado, id: string) => e.lavados.find((l) => l.id === id)!;

describe("D1 en el equipo: el reloj corrido se avisa en la conexión", () => {
  const SERVIDOR = Date.UTC(2026, 11, 23, 0, 24);
  const fecha = new Date(SERVIDOR).toUTCString();

  it("compara el reloj del equipo con el header Date del servidor", () => {
    expect(desfaseConServidor(fecha, SERVIDOR + 3 * 60 * 60_000)).toBe(3 * 60 * 60_000);
    expect(desfaseConServidor(null, SERVIDOR)).toBeNull();
    expect(desfaseConServidor("cualquier cosa", SERVIDOR)).toBeNull();
  });

  it("más de 10 min de diferencia es adelantado o atrasado; hasta 10 min, nada", () => {
    expect(estadoDelReloj(11 * MINUTO)).toBe("adelantado");
    expect(estadoDelReloj(-11 * MINUTO)).toBe("atrasado");
    expect(estadoDelReloj(10 * MINUTO)).toBeNull();
    expect(estadoDelReloj(-10 * MINUTO)).toBeNull();
    expect(estadoDelReloj(null)).toBeNull();
  });

  it("la conexión lo dice en una línea; sin conexión manda la conexión, y sin reloj corrido no cambia nada", () => {
    const base = { conectado: true, guardando: false, pendientes: 0 };
    expect(textoDeConexion({ ...base, reloj: "adelantado" })).toBe("El reloj de este equipo está adelantado. Corregí la fecha y hora de la compu.");
    expect(textoDeConexion({ ...base, reloj: "atrasado" })).toBe("El reloj de este equipo está atrasado. Corregí la fecha y hora de la compu.");
    expect(textoDeConexion({ ...base, conectado: false, reloj: "adelantado" })).toBe("Sin conexión");
    expect(textoDeConexion({ ...base, reloj: null })).toBeNull();
    expect(textoDeConexion({ ...base, pendientes: 1, reloj: null })).toBe("Guardando…");
  });

  it("con el reloj corrido y cambios trabados, dice las dos cosas", () => {
    const base = { conectado: true, guardando: false, pendientes: 3, reloj: "adelantado" as const };
    const reloj = "El reloj de este equipo está adelantado. Corregí la fecha y hora de la compu.";
    expect(textoDeConexion({ ...base, trabados: 3 })).toBe(`${reloj} 3 cambios no se pudieron guardar todavía. Se sigue intentando.`);
    expect(textoDeConexion({ ...base, trabados: 1 })).toBe(`${reloj} Un cambio no se pudo guardar todavía. Se sigue intentando.`);
    expect(textoDeConexion({ ...base, trabados: 0 })).toBe(reloj);
  });
});

describe("DEF-B2: de Detailing a un lavado pide la hora de retiro", () => {
  it("sin hora no entra (admitir), con el mismo motivo de la carga", () => {
    const { e, l } = cargado(vacio(), { servicio: SERVICIO_DETAILING, salida: "" });
    expect(admitir(e, cambiar(l, { servicio: "tradicional" }))).toBe(ERROR_HORA_OBLIGATORIA);
    expect(admitir(e, cambiar(l, { servicio: "tradicional", salida: "  " }))).toBe(ERROR_HORA_OBLIGATORIA);
    expect(admitir(e, cambiar(l, { servicio: "tradicional", salida: "18:30" }))).toBeNull();
    const r = probar(e, cambiar(l, { servicio: "tradicional" }) as never);
    expect(r).toEqual({ ok: false, errores: { lavado: ERROR_HORA_OBLIGATORIA } });
  });

  it("en el mismo tablero o hacia Detailing no la pide", () => {
    const lavado = cargado(vacio());
    expect(admitir(lavado.e, cambiar(lavado.l, { servicio: "premium" }))).toBeNull();
    expect(admitir(lavado.e, cambiar(lavado.l, { servicio: SERVICIO_DETAILING }))).toBeNull();
    const det = cargado(vacio(), { servicio: SERVICIO_DETAILING, salida: "" });
    expect(admitir(det.e, cambiar(det.l, { servicio: SERVICIO_DETAILING, extras: ["motor"] }))).toBeNull();
  });

  it("con hora: queda con su salida (y «Espera en el local»), con el semáforo, y «entró» no cambia", () => {
    const { e, l } = cargado(vacio(), { servicio: SERVICIO_DETAILING, salida: "" });
    const despues = { ...e, ahora: e.ahora + 5 * MINUTO };
    const r = intentar(despues, { ...cambiar(l, { servicio: "tradicional", salida: "18:30", esperaEnLocal: true }), hora: despues.ahora });
    if (!r.ok) throw new Error(r.motivo);
    const movido = de(r.estado, l.id);
    expect(movido).toMatchObject({ salida: inicioDelDia(e.ahora) + (18 * 60 + 30) * MINUTO, esperaEnLocal: true, entro: l.entro });
    expect(movido.detailing).toBeUndefined();
    expect(lavandoEn(r.estado, 1).map((x) => x.id)).toEqual([l.id]);
  });

  it("una hora mal escrita no entra, con el error de la carga, y el estado no cambia", () => {
    const { e, l } = cargado(vacio(), { servicio: SERVICIO_DETAILING, salida: "" });
    expect(intentar(e, { ...cambiar(l, { servicio: "tradicional", salida: "25:00" }), hora: e.ahora })).toEqual({ ok: false, motivo: ERROR_SALIDA });
  });

  it("un cambio guardado antes, sin hora, se sigue reaplicando (el reductor no la pide)", () => {
    const { e, l } = cargado(vacio(), { servicio: SERVICIO_DETAILING, salida: "" });
    const r = intentar(e, { ...cambiar(l, { servicio: "tradicional" }), hora: e.ahora });
    if (!r.ok) throw new Error(r.motivo);
    expect(de(r.estado, l.id)).toMatchObject({ servicio: "tradicional", entro: l.entro });
    expect(de(r.estado, l.id).salida).toBeUndefined();
  });

  it("la forma acepta `salida` y `esperaEnLocal` opcionales", () => {
    expect(formaValida("cambiarServicio", { lavadoId: "x", servicio: "premium", extras: [], salida: "18:30", esperaEnLocal: true })).toBe(true);
    expect(formaValida("cambiarServicio", { lavadoId: "x", servicio: "premium", extras: [] })).toBe(true);
    expect(formaValida("cambiarServicio", { lavadoId: "x", servicio: "premium", extras: [], salida: 1830 })).toBe(false);
    expect(formaValida("cambiarServicio", { lavadoId: "x", servicio: "premium", extras: [], esperaEnLocal: "sí" })).toBe(false);
  });

  it("«Cambiar servicio» muestra la hora y «Espera en el local» al cruzar a lavado, con la sugerencia; en el mismo tablero, no", () => {
    // Cargado para Detailing con el servicio Tradicional elegido: el picker arranca cruzando a lavado.
    const cruza = cargado(vacio(), { detailing: true, salida: "" });
    const html = renderToStaticMarkup(createElement(CambiarServicio, { lavado: cruza.l, estado: cruza.e, hacer: () => {}, cerrar: () => {} }));
    expect(html).toContain("¿A qué hora lo retira?");
    expect(html).toContain("Espera en el local");
    expect(html).toContain("Puede estar");
    const mismo = cargado(vacio());
    const otro = renderToStaticMarkup(createElement(CambiarServicio, { lavado: mismo.l, estado: mismo.e, hacer: () => {}, cerrar: () => {} }));
    expect(otro).not.toContain("¿A qué hora lo retira?");
  });
});

describe("DEF-B4: la hoja de caja dice lo que falta cobrar", () => {
  it("trae cuánto falta cobrar y cuántos autos, como Caja", () => {
    const a = cargado(vacio());
    const b = cargado(a.e, { servicio: "premium" });
    const e = secarYListo(secarYListo(b.e, a.l.id), b.l.id);
    const h = hojaDeCaja(e, 1);
    expect(h.faltaCobrar).toEqual({ total: a.l.importe + b.l.importe, autos: 2 });
    expect(h.faltaCobrar).toEqual(porCobrarDe(e, 1));
    expect(hojaDeCaja(vacio(), 1).faltaCobrar).toEqual({ total: 0, autos: 0 });
  });
});

describe("DEF-B1: las pestañas de etapa en el celular", () => {
  const html = renderToStaticMarkup(
    createElement(PestanasMostrador, { paso: "lavando", elegir: () => {}, cuentas: { esperando: 1, lavando: 3, secado: 1, retirar: 2 }, cupos: { lavando: 5, secado: 3 } }),
  );

  it("se desplazan dentro de su caja si no entran, sin cortar la última", () => {
    const caja = /role="group"[^>]*class="([^"]*)"/.exec(html)?.[1].split(" ") ?? [];
    expect(caja).toContain("overflow-x-auto");
    const botones = [...html.matchAll(/<button[^>]*class="([^"]*)"/g)].map((m) => m[1].split(" "));
    expect(botones).toHaveLength(4);
    for (const b of botones) expect(b).toContain("shrink-0");
  });

  it("cada una se llama con su etapa y su cuenta; «Espera» ahora es «En cola»", () => {
    expect(html).toContain('aria-label="En cola, 1"');
    expect(html).toContain('aria-label="Lavando, 3 de 5"');
    expect(html).toContain('aria-label="Secado, 1 de 3"');
    expect(html).toContain('aria-label="Retirar, 2"');
    expect(html).toContain(">En cola<");
    expect(html).not.toContain(">Espera<");
  });
});

/** Los botones de un elemento ya armado (sin DOM): su texto y su `onClick`. */
function botones(nodo: ReactNode): { texto: string; onClick: () => void }[] {
  if (Array.isArray(nodo)) return nodo.flatMap(botones);
  if (!isValidElement(nodo)) return [];
  const el = nodo as ReactElement<{ children?: ReactNode; onClick?: () => void }>;
  const texto = (x: ReactNode): string =>
    typeof x === "string" || typeof x === "number" ? String(x) : Array.isArray(x) ? x.map(texto).join("") : isValidElement(x) ? texto((x.props as { children?: ReactNode }).children) : "";
  const propios = el.type === "button" && el.props.onClick ? [{ texto: texto(el.props.children), onClick: el.props.onClick }] : [];
  return [...propios, ...botones(el.props.children)];
}

describe("detalles de la carga", () => {
  const campo = (limpiarError: () => void) =>
    CampoHoraSalida({
      sugerida: Date.UTC(2026, 11, 8, 17, 40), rapidas: [{ valor: Date.UTC(2026, 11, 8, 18), texto: "18:00" }],
      salida: "", setSalida: () => {}, esperaEnLocal: false, setEsperaEnLocal: () => {}, error: ERROR_HORA_OBLIGATORIA, limpiarError,
    });

  it.each(["Usar", "18:00", "Espera en el local"])("tocar «%s» saca el error «Poné a qué hora…»", (boton) => {
    const limpiar = vi.fn();
    const b = botones(campo(limpiar)).find((x) => x.texto.includes(boton));
    expect(b).toBeDefined();
    b!.onClick();
    expect(limpiar).toHaveBeenCalledTimes(1);
  });

  it("«Nombre» dice que es obligatorio, como la hora", () => {
    const html = renderToStaticMarkup(createElement(CampoNombre, { nombre: "", setNombre: () => {}, guardado: "" }));
    expect(html).toMatch(/Nombre<span[^>]*>obligatorio</);
  });
});

describe("la tarjeta en Lavando dice cuándo entró el auto, no cuándo empezó a lavarse", () => {
  const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const tarjeta = (e: Estado, id: string) => texto(renderToStaticMarkup(createElement(AutoAdentro, { lavado: de(e, id), estado: e, hacer: () => {} })));

  it("el que esperó en la cola: «entró» con su llegada y «lavando desde» con cuándo le tocó", () => {
    let e = vacio();
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      const c = cargado(e);
      e = c.e;
      ids.push(c.l.id);
    }
    const cola = cargado(e);
    expect(estadoDe(cola.l)).toBe("esperando");
    e = pasarASecado({ ...cola.e, ahora: cola.e.ahora + 20 * MINUTO }, ids[0]);
    expect(de(e, cola.l.id).empezo).toBe(cola.l.entro + 20 * MINUTO);
    const t = tarjeta(e, cola.l.id);
    expect(t).toContain(`entró ${hora(cola.l.entro)} · lavando desde ${hora(cola.l.entro + 20 * MINUTO)} , hace 0 minutos`);
  });

  it("el que entró directo a lavar: solo «entró» con su llegada", () => {
    const { e, l } = cargado(vacio());
    const t = tarjeta({ ...e, ahora: e.ahora + 7 * MINUTO }, l.id);
    expect(t).toContain(`entró ${hora(l.entro)} , hace 7 minutos`);
    expect(t).not.toContain("lavando desde");
  });

  it("de Detailing a lavado otro día: «entró» con el día y la hora que lo dejaron, y desde cuándo se lava", () => {
    const { e, l } = cargado(vacio(), { servicio: SERVICIO_DETAILING, salida: "" });
    const despues = { ...e, ahora: e.ahora + DIA };
    const r = intentar(despues, { ...cambiar(l, { servicio: "tradicional", salida: "23:30" }), hora: despues.ahora });
    if (!r.ok) throw new Error(r.motivo);
    expect(estadoDe(de(r.estado, l.id))).toBe("lavando");
    const t = tarjeta(r.estado, l.id);
    expect(t).toContain(`entró ${diaCorto(l.entro)}, ${hora(l.entro)} · lavando desde ${hora(despues.ahora)} , hace 0 minutos`);
  });
});

describe("«Esperando» ahora es «En cola» en todo lo que ve el encargado", () => {
  it("«Por hora de salida» dice «En cola» para el que espera lugar", () => {
    let e = vacio();
    for (let i = 0; i < 3; i++) e = cargado(e).e;
    const cola = cargado(e);
    expect(estadoDe(cola.l)).toBe("esperando");
    const html = renderToStaticMarkup(createElement(ListaSalidas, { estado: cola.e, local: 1 }));
    expect(html).toContain("<span>En cola</span>");
    expect(html).toContain("<span>Lavando</span>");
    expect(html).not.toContain("Esperando");
  });

  it("la columna de Detailing que espera cupo se llama «En cola»", () => {
    const html = renderToStaticMarkup(createElement(PantallaDetailing, { estado: vacio(), hacer: () => {}, local: 1 }));
    expect(html).toMatch(/id="detailing-esperando"[^>]*>En cola</);
    expect(html).not.toContain("Esperando");
  });
});
