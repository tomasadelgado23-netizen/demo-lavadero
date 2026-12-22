// Reunión en Alvear: «ACÁ SÍ O SÍ debe decir A secado — es obligatorio secar los autos».
// Un auto del lavado se termina solo desde Secado; el detailing sigue terminándose directo.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AutoAdentro } from "@/components/AutoAdentro";
import { cargarAuto, cerrarDia, marcarListo, pasarASecado, type DatosAuto } from "./acciones";
import { etapaAnterior, volverEtapa } from "./acciones/anular";
import { cambiarServicio } from "./acciones/cambiar-servicio";
import { aplicar, intentar, type Comando } from "./comandos";
import { SERVICIO_DETAILING } from "./detailing";
import { estadoDe } from "./lugares";
import { vacio } from "./pruebas/locales";
import { aplicarGuardado } from "./servidor/comandos";
import type { Estado, Lavado } from "./tipos";

const PRIMERO_SECADO = "Primero pasalo a secado.";
let k = 0;
function cargado(e: Estado, cambio: Partial<DatosAuto> = {}) {
  const i = k++;
  const r = cargarAuto(e, { patente: `AE${100 + i}SO`, telefono: `35155542${String(i % 100).padStart(2, "0")}`, servicio: "tradicional", local: 1, nombre: `C ${i}`, ...cambio });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, l: r.estado.lavados.at(-1) as Lavado };
}
const listo = (l: Lavado, avisar = false): Comando => ({ id: `l-${l.id}-${avisar}`, tipo: "marcarListo", datos: { lavadoId: l.id, avisar }, hora: 0, local: l.local });
const de = (e: Estado, id: string) => e.lavados.find((l) => l.id === id)!;
const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("secar es obligatorio", () => {
  it("un auto en Lavando no se termina: lo dice y el estado queda igual (en el equipo y en el servidor)", () => {
    const { e, l } = cargado(vacio());
    const c = { ...listo(l), hora: e.ahora };
    expect(intentar(e, c)).toEqual({ ok: false, motivo: PRIMERO_SECADO });
    expect(aplicar(e, c)).toBe(e);
    expect(aplicarGuardado(e, c)).toEqual({ ok: false, motivo: PRIMERO_SECADO });
    expect(marcarListo(e, l.id, false)).toBe(e);
  });

  it("desde Secado se termina, con aviso o sin aviso", () => {
    const { e, l } = cargado(vacio());
    const secando = pasarASecado(e, l.id);
    for (const avisar of [true, false]) {
      const r = intentar(secando, { ...listo(l, avisar), hora: secando.ahora });
      expect(r.ok).toBe(true);
      if (r.ok) expect(estadoDe(de(r.estado, l.id))).toBe("listo");
    }
  });

  it("el detailing se termina directo, sin secado", () => {
    const { e, l } = cargado(vacio(), { servicio: SERVICIO_DETAILING });
    const r = intentar(e, { ...listo(l), hora: e.ahora });
    expect(r.ok).toBe(true);
    if (r.ok) expect(de(r.estado, l.id).secado).toBeUndefined();
  });

  it("listo vuelve a Secado; un listo viejo sin secado (de antes) vuelve a Lavando", () => {
    const { e, l } = cargado(vacio());
    const terminado = marcarListo(pasarASecado(e, l.id), l.id, false);
    expect(etapaAnterior(de(terminado, l.id))).toBe("Secado");
    const r = volverEtapa(terminado, l.id);
    expect(r.ok && estadoDe(de(r.estado, l.id))).toBe("secado");
    const viejo: Lavado = { ...de(e, l.id), listo: e.ahora };
    expect(etapaAnterior(viejo)).toBe("Lavando");
  });

  it("de Detailing al lavado queda en Lavando (o Esperando), no listo: después tiene que pasar por secado", () => {
    const { e, l } = cargado(vacio(), { servicio: SERVICIO_DETAILING });
    const r = cambiarServicio(e, l.id, "tradicional", []);
    if (!r.ok) throw new Error("no cambió");
    expect(estadoDe(de(r.estado, l.id))).toBe("lavando");
    expect(intentar(r.estado, { ...listo(l), hora: r.estado.ahora })).toEqual({ ok: false, motivo: PRIMERO_SECADO });
  });

  it("el cierre de las 21 termina igual los que quedaron en Lavando y en Secado", () => {
    const uno = cargado(vacio());
    const dos = cargado(uno.e);
    const cerrado = cerrarDia(pasarASecado(dos.e, dos.l.id), false);
    expect(estadoDe(de(cerrado, uno.l.id))).toBe("listo");
    expect(estadoDe(de(cerrado, dos.l.id))).toBe("listo");
  });
});

describe("la tarjeta del auto", () => {
  const tarjeta = (e: Estado, l: Lavado) => texto(renderToStaticMarkup(createElement(AutoAdentro, { lavado: de(e, l.id), estado: e, hacer: () => {} })));

  it("en Lavando muestra solo «A secado»", () => {
    const { e, l } = cargado(vacio());
    const t = tarjeta(e, l);
    expect(t).toContain("A secado");
    expect(t).not.toContain(" Listo ");
  });

  it("en Lavando con el secado lleno, «Secado lleno» y nada de Listo", () => {
    let e = vacio();
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      const c = cargado(e);
      e = c.e;
      ids.push(c.l.id);
    }
    e = { ...e, locales: { ...e.locales, 1: { ...e.locales[1], cupos: { secado: 1, detailing: 1 } } } };
    e = pasarASecado(e, ids[0]);
    const t = tarjeta(e, de(e, ids[1]));
    expect(t).toContain("Secado lleno");
    expect(t).not.toContain(" Listo ");
  });

  it("en Secado muestra «Listo»", () => {
    const { e, l } = cargado(vacio());
    const s = pasarASecado(e, l.id);
    const t = tarjeta(s, de(s, l.id));
    expect(t).toContain(" Listo ");
    expect(t).not.toContain("A secado");
  });
});
