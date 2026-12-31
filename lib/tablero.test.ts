// Menos es más (odd/tasks/menos-es-mas.md): Inicio, Detailing y la hoja del auto (S4 a S7).
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HojaDelAuto, etapaDeLaHoja, useHojaDelAuto, type PasoHoja } from "@/components/HojaDelAuto";
import { ListaSalidas } from "@/components/ListaSalidas";
import { PantallaDetailing } from "@/components/PantallaDetailing";
import { PantallaMostrador } from "@/components/PantallaMostrador";
import { BotonDelAuto } from "@/components/TarjetaDelAuto";
import { cargarAuto, cobrar, crearPromo, pasarASecado, type DatosAuto } from "./acciones";
import { NOTA_PROMO_NUEVOS } from "./consultas";
import { SERVICIO_DETAILING } from "./detailing";
import { DIA, MINUTO, inicioDelDia, pesos } from "./formato";
import { esperandoEn, lavandoEn } from "./lugares";
import { secarYListo } from "./pruebas/listo";
import { vacio } from "./pruebas/locales";
import { tocar, usar } from "./pruebas/tocar";
import { textoDeLaHora } from "./tablero";
import type { Estado, Lavado } from "./tipos";

let k = 0;
function cargado(e: Estado, cambio: Partial<DatosAuto> = {}) {
  const i = k++;
  const r = cargarAuto(e, { patente: `AH${100 + i}MM`, telefono: `3514443${100 + i}`, servicio: "tradicional", local: 1, nombre: `Cliente ${i}`, ...cambio });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, l: r.estado.lavados.at(-1) as Lavado };
}
const base = (): Estado => ({ ...vacio(), ahora: inicioDelDia(vacio().ahora) + 10 * 60 * MINUTO });
const de = (e: Estado, id: string) => e.lavados.find((l) => l.id === id)!;
const html = <P extends object>(C: ComponentType<P>, props: P) => renderToStaticMarkup(createElement(C, props));
const texto = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const inicio = (e: Estado) => html(PantallaMostrador, { estado: e, hacer: () => {}, local: 1 });
const columna = (h: string, id: string) => new RegExp(`<section aria-labelledby="${id}"[\\s\\S]*?</section>`).exec(h)?.[0] ?? "";
const patentes = (h: string) => [...h.matchAll(/aria-label="Ver ([A-Z0-9]+)"/g)].map((m) => m[1]);
const conLugares = (e: Estado, lugares: number, secado = 4): Estado => ({ ...e, locales: { ...e.locales, 1: { ...e.locales[1], lugares, cupos: { secado, detailing: 1 } } } });

describe("Inicio, por etapa (S4)", () => {
  it("cada columna va por hora de salida, sin hora al final y por llegada; la lógica no cambia de orden", () => {
    const tarde = cargado(conLugares(base(), 5), { salida: "19:00" });
    const sin = cargado(tarde.e);
    const temprano = cargado(sin.e, { salida: "12:00" });
    const h = inicio(temprano.e);
    expect(patentes(columna(h, "paso-lavando"))).toEqual([temprano.l.patente, tarde.l.patente, sin.l.patente]);
    expect(lavandoEn(temprano.e, 1).map((l) => l.id)).toEqual([tarde.l.id, sin.l.id, temprano.l.id]);
    const seco = [tarde, sin, temprano].reduce((x, a) => pasarASecado(x, a.l.id), temprano.e);
    expect(patentes(columna(inicio(seco), "paso-secado"))).toEqual([temprano.l.patente, tarde.l.patente, sin.l.patente]);
  });
  it("«En espera» por hora de salida, y siempre en su lugar para que nada se corra; «Lleno» solo si no hay lugar", () => {
    const uno = cargado(conLugares(base(), 1), { salida: "18:00" });
    const libre = inicio(conLugares(uno.e, 2));
    expect(patentes(columna(libre, "paso-esperando"))).toEqual([]);
    expect(libre).not.toContain("Lleno");
    const b = cargado(uno.e, { salida: "20:00" });
    const c = cargado(b.e, { salida: "19:00" });
    expect(esperandoEn(c.e, 1)).toHaveLength(2);
    const h = inicio(c.e);
    expect(patentes(columna(h, "paso-esperando"))).toEqual([c.l.patente, b.l.patente]);
    expect(columna(h, "paso-lavando")).toContain(">Lleno<");
    expect(columna(h, "paso-secado")).not.toContain("Lleno");
  });
  it("con el secado lleno, «A secado» no se puede tocar y dice por qué", () => {
    const a = cargado(conLugares(base(), 2, 1), { salida: "18:00" });
    const b = cargado(pasarASecado(a.e, a.l.id), { salida: "18:30" });
    const lavando = columna(inicio(b.e), "paso-lavando");
    expect(lavando).toMatch(/disabled=""[^>]*>Secado lleno</);
    expect(lavando).toContain("sigue en Lavando");
  });
  it("la tarjeta muestra solo la hora; el color y el texto oculto dicen si llega; solo la que no llega lleva WhatsApp, con el mensaje de demora", () => {
    const sale = cargado(conLugares(base(), 5), { salida: "18:15", modelo: "Taos" });
    const justo = cargado(sale.e, { salida: "10:50" });
    const tarde = cargado(justo.e, { salida: "10:30" });
    const h = inicio(tarde.e);
    const hora = (color: string, visible: string, oculto: string) =>
      expect(h).toMatch(new RegExp(`${color}"><span aria-hidden="true">${visible}</span><span class="sr-only">${oculto}</span>`));
    hora("text-tinta", "18:15", "sale 18:15");
    hora("text-tinta", "10:50", "sale 10:50");
    hora("text-error", "10:30", "sale 10:30, no llega");
    expect(h).toContain('title="Sale 10:30, no llega. Entró 10:00."');
    expect(h.replace(/<span class="sr-only">[^<]*<\/span>/g, "").replace(/<[^>]+>/g, " ")).not.toMatch(/Sale|Justo|No llega/i);
    const avisos = [...h.matchAll(/<a href="([^"]+)"[^>]*aria-label="([^"]+)"/g)];
    expect(avisos.map((m) => m[2])).toEqual([`Avisar por WhatsApp que no llega, ${tarde.l.patente}`]);
    expect(decodeURIComponent(avisos[0][1])).toContain("va a estar listo a las 10:45");
    // Lejos de la hora también: no hace falta que falten 30 minutos.
    const lejos = cargado(conLugares(base(), 1), { salida: "18:00", servicio: "superPremium" });
    expect(inicio(cargado(lejos.e, { salida: "11:20" }).e)).toContain("Avisar por WhatsApp que no llega");
  });
  it("en Listos, el importe en lugar de la hora, el que espera hace más primero, y el día si es de otro día", () => {
    const a = cargado(conLugares(base(), 5), { salida: "19:00" });
    const b = cargado(a.e, { salida: "12:00", servicio: "premium" });
    let e = secarYListo(b.e, a.l.id);
    e = secarYListo({ ...e, ahora: e.ahora + 5 * MINUTO }, b.l.id);
    const listos = columna(inicio(e), "paso-retirar");
    expect(listos).toContain(">Listos<");
    expect(patentes(listos)).toEqual([a.l.patente, b.l.patente]);
    expect(listos).toContain(pesos(a.l.importe));
    expect(listos).not.toMatch(/Sale|Listo el/);
    expect(columna(inicio({ ...e, ahora: e.ahora + DIA }), "paso-retirar")).toContain("Listo el 8/12");
  });
  it("la nota del cliente queda a la vista, en ámbar, mientras el auto está adentro", () => {
    const a = cargado(base(), { salida: "18:00", nota: "No tocar el baúl" });
    expect(inicio(a.e)).toMatch(/text-ambar-texto[^>]*>(<span[^>]*>Nota fija: <\/span>)?No tocar el baúl/);
  });
  it("sin la franja, el aviso de arriba ni palabras de antes", () => {
    const t = texto(inicio(cargado(base(), { salida: "10:20" }).e));
    for (const x of ["Próximas salidas", "sigue en Lavando", "Entra un auto", "Para retirar", "Corregir", "·"]) expect(t).not.toContain(x);
    expect(t).toContain("Cargar vehículo");
  });
});

it("por hora (S4): todos los de adentro, con su etapa y su acción", () => {
  const a = cargado(conLugares(base(), 1), { salida: "18:00", modelo: "Gol" });
  const b = cargado(a.e, { salida: "10:20" });
  const h = html(ListaSalidas, { estado: b.e, local: 1, hacer: () => {}, abrir: () => {} });
  expect(patentes(h)).toEqual([b.l.patente, a.l.patente]);
  expect(texto(h)).toContain("En espera");
  expect(texto(h)).toContain("sale 10:20, no llega");
  expect(h.replace(/<span class="sr-only">[^<]*<\/span>/g, "").replace(/<[^>]+>/g, " ")).not.toMatch(/Justo|No llega/i);
  expect(h).toContain(`A secado, ${a.l.patente}`);
  expect(texto(html(ListaSalidas, { estado: base(), local: 1, hacer: () => {}, abrir: () => {} }))).toBe("Sin autos");
});

it("Detailing (S7): los días que lleva, y en la cola cuándo llegó", () => {
  const a = cargado(base(), { servicio: SERVICIO_DETAILING, modelo: "Amarok" });
  const b = cargado({ ...a.e, ahora: a.e.ahora + 2 * DIA }, { servicio: SERVICIO_DETAILING });
  const h = html(PantallaDetailing, { estado: b.e, hacer: () => {}, local: 1 });
  expect(texto(columna(h, "detailing-adentro"))).toContain("Lleno");
  expect(texto(columna(h, "detailing-adentro"))).toContain("Día 3");
  expect(texto(columna(h, "detailing-esperando"))).toContain("Llegó hoy");
  expect(textoDeLaHora(b.e, de(b.e, a.l.id))).toBe("Entró martes 8/12 10:00.");
  expect(texto(columna(html(PantallaDetailing, { estado: a.e, hacer: () => {}, local: 1 }), "detailing-esperando"))).toContain("Sin autos");
});

describe("la hoja del auto (S5, S6)", () => {
  const hoja = (e: Estado, l: Lavado, paso: PasoHoja = "detalle") => html(HojaDelAuto, { estado: e, hacer: () => {}, vista: { lavado: de(e, l.id), paso }, ir: () => {}, cerrar: () => {} });

  it("en cola: «Lavar» (acá, sin lugar), sin «Volver a»; se puede cambiar el servicio y anular", () => {
    const a = cargado(conLugares(base(), 1), { salida: "18:00" });
    const b = cargado(a.e, { salida: "19:00", modelo: "Onix", nombre: "Ana Sosa" });
    const t = texto(hoja(b.e, b.l));
    for (const x of ["Onix de Ana Sosa", "Sin lugar", "Sale 19:00.", "Cambiar servicio", "Anular lavado", "Escribir por WhatsApp"]) expect(t).toContain(x);
    for (const x of ["A secado", "Volver a", "Cobrar"]) expect(t).not.toContain(x);
  });
  it("lavando y tarde: «A secado», el aviso de demora, servicio, adicionales, nota y total", () => {
    const { e, l } = cargado(base(), { salida: "10:30", extras: ["motor"], nota: "Sin siliconas" });
    const h = hoja(e, l);
    const t = texto(h);
    for (const x of ["No llega a las 10:30. Va a estar 10:45.", "A secado", "Avisar por WhatsApp", "Servicio Tradicional", "Adicionales Motor", "Nota fija Sin siliconas", `Total ${pesos(l.importe)}`]) expect(t).toContain(x);
    expect(decodeURIComponent(h)).toContain("va a estar listo a las 10:45");
  });
  it("sin adicionales ni nota, esas filas no están", () => {
    const { e, l } = cargado(base(), { salida: "18:00" });
    expect(texto(hoja(e, l))).not.toMatch(/Adicionales|Nota/);
  });
  it("en secado: «Listo» y «Volver a Lavando», que con Lavando lleno dice por qué no", () => {
    const { e, l } = cargado(conLugares(base(), 1), { salida: "18:00" });
    const seco = pasarASecado(e, l.id);
    expect(hoja(seco, l)).toContain(">Listo<");
    expect(hoja(seco, l)).toContain(">Volver a Lavando<");
    expect(hoja(cargado(seco).e, l)).toMatch(/disabled=""[^>]*>Lavando lleno</);
  });
  it("«Listo» pregunta si se avisa, en la misma hoja", () => {
    const { e, l } = cargado(base(), { salida: "18:00" });
    const h = hoja(pasarASecado(e, l.id), l, "aviso");
    expect(h).toContain(">Listo y avisar<");
    expect(h).toContain(">Listo sin avisar<");
    expect(h.match(/<dialog/g)).toHaveLength(1);
  });
  it("listo: cuándo y si se avisó, «Cobrar» y «Volver a Secado»; los medios con cada cuenta y la nota de la promo", () => {
    const { e, l } = cargado(base(), { salida: "18:00" });
    const promo = crearPromo({ ...e, ahora: e.ahora + MINUTO, cuentas: ["Naranja X"] }, 1, { tipo: "unDia", dia: inicioDelDia(e.ahora), descuento: 20 }, "p1");
    if (!promo.ok) throw new Error("sin promo");
    const listo = secarYListo(promo.estado, l.id, false);
    const t = texto(hoja(listo, l));
    expect(t).toContain("Listo 10:01, sin avisar.");
    expect(t).toContain("Volver a Secado");
    const medios = texto(hoja(listo, l, "cobrar"));
    // El total está en su campo, para poder cambiarlo (cola-y-carga, S4).
    expect(hoja(listo, l, "cobrar")).toContain(`value="${pesos(l.importe)}"`);
    for (const x of ["Cobrar", "Total", "Efectivo", "Débito", "Crédito", "Transferencia a", "Naranja X", NOTA_PROMO_NUEVOS]) expect(medios).toContain(x);
    expect(texto(hoja({ ...listo, cuentas: [] }, l, "cobrar"))).toContain("Transferencia");
  });
  it("«Anular lavado» confirma ahí mismo", () => {
    const { e, l } = cargado(base(), { salida: "18:00" });
    expect(hoja(e, l)).not.toContain("¿Anular");
    const t = texto(hoja(e, l, "anular"));
    expect(t).toContain(`¿Anular el lavado de ${l.patente}?`);
    expect(t).toContain("No anular");
  });

  it("otro equipo: si lo pasa de etapa, vuelve al detalle; si lo cobra o anula, la hoja se cierra", () => {
    const { e, l } = cargado(base(), { salida: "18:00" });
    const seco = pasarASecado(e, l.id);
    const listo = secarYListo(e, l.id);
    let vista: ReturnType<typeof useHojaDelAuto>["vista"] = null;
    const Prueba = ({ estados, paso }: { estados: Estado[]; paso: number }) => {
      const h = useHojaDelAuto(estados[Math.min(paso, estados.length - 1)]);
      vista = h.vista;
      return createElement("i", { onClick: h.abrir });
    };
    const ver = (...estados: Estado[]) => {
      let i = 0;
      const C = () => Prueba({ estados, paso: i });
      usar(C, {}, (x) => {
        (x as React.ReactElement<{ onClick: ReturnType<typeof useHojaDelAuto>["abrir"] }>).props.onClick({ timeStamp: 1e9 + k++ * 1e6 }, de(estados[0], l.id), "aviso");
        i = 1;
      }, ...estados.slice(2).map((_, n) => () => {
        i = n + 2;
      }));
      return vista;
    };
    expect(etapaDeLaHoja(de(seco, l.id))).not.toBe(etapaDeLaHoja(de(listo, l.id)));
    expect(ver(seco, seco)?.paso).toBe("aviso");
    expect(ver(seco, listo)).toMatchObject({ paso: "detalle", lavado: { id: l.id } });
    // Va y vuelve de etapa: «Listo y avisar» no reaparece solo.
    expect(ver(seco, listo, seco)?.paso).toBe("detalle");
    expect(ver(seco, cobrar(listo, l.id, "efectivo"))).toBeNull();
    expect(ver(seco, { ...seco, lavados: [] })).toBeNull();
  });
  it.each([["Listo", "aviso"], ["Cobrar", "cobrar"]] as const)("«%s» de la tarjeta abre la hoja en ese paso, sin hacer nada todavía", (nombre, paso) => {
    const { e, l } = cargado(base(), { salida: "18:00" });
    const estado = nombre === "Listo" ? pasarASecado(e, l.id) : secarYListo(e, l.id);
    const abrir = vi.fn();
    const hacer = vi.fn();
    const lavado = de(estado, l.id);
    usar(BotonDelAuto, { lavado, estado, hacer, abrir }, (x) => tocar(x, nombre, 5));
    expect(abrir.mock.calls).toEqual([[{ timeStamp: 5 }, lavado, paso]]);
    expect(hacer).not.toHaveBeenCalled();
  });
});
