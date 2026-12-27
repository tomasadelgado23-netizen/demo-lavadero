// Hora de salida que organiza el día (odd/tasks/hora-salida.md, S1–S7, la «franja simple» 05):
// estimación «listo ~», semáforo, franja «Próximas salidas», aviso de 30 min, sugerencia al cargar
// y hora obligatoria (solo para lo nuevo, en `admitir`; lo guardado se reaplica igual).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AutoAdentro } from "@/components/AutoAdentro";
import { AjustesLocal } from "@/components/AjustesLocal";
import { FormularioAuto, erroresDelRechazo } from "@/components/FormularioAuto";
import { PantallaMostrador } from "@/components/PantallaMostrador";
import { cargarAuto, pasarASecado, type DatosAuto } from "./acciones";
import { admitir, intentar, pedir, probar, type Comando } from "./comandos";
import { SERVICIO_DETAILING } from "./detailing";
import {
  ERROR_HORA_OBLIGATORIA,
  MINUTOS_SECADO,
  alertasSalida,
  editarMinutosSecado,
  enlaceDemora,
  horasRapidas,
  listosEstimados,
  minutosSecadoDe,
  proximasSalidas,
  puedeEstar,
  semaforo,
  textoAlerta,
  textoDemora,
} from "./estimacion";
import { MINUTO, hora, inicioDelDia } from "./formato";
import { vacio } from "./pruebas/locales";
import { formaValida } from "./servidor/forma";
import { SOLO_EL_DUENO, autorizar } from "./servidor/permisos";
import { cargarEstado } from "./servidor/comandos";
import { marcarListo } from "./acciones";
import { paraRetirar } from "./consultas";
import type { Estado, Lavado } from "./tipos";

let n = 0;
const datos = (cambio: Partial<DatosAuto> = {}): DatosAuto => {
  const k = n++;
  return {
    patente: `AH${String(100 + (k % 900)).padStart(3, "0")}SA`, telefono: `35155577${String(k % 100).padStart(2, "0")}`,
    servicio: "tradicional", local: 1, nombre: `Cliente ${k}`, ...cambio,
  };
};
/** A las 10:00 del día de prueba, sin nadie adentro. */
const base = (): Estado => {
  const e = vacio();
  return { ...e, ahora: inicioDelDia(e.ahora) + 10 * 60 * MINUTO };
};
const aLas = (e: Estado, h: number, m = 0) => inicioDelDia(e.ahora) + (h * 60 + m) * MINUTO;
const reloj = (e: Estado, h: number, m = 0): Estado => ({ ...e, ahora: aLas(e, h, m) });
function cargado(e: Estado, cambio: Partial<DatosAuto> = {}) {
  const r = cargarAuto(e, datos(cambio));
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, l: r.estado.lavados.at(-1) as Lavado };
}
const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/\s+/g, " ");

describe("estimación: a qué hora queda listo cada auto (S2)", () => {
  it("en Lavando: lo que falta de su servicio más el secado (15 min sin dato)", () => {
    const { e, l } = cargado(base(), { servicio: "tradicional" }); // 30 min, entra 10:00
    expect(MINUTOS_SECADO).toBe(15);
    expect(minutosSecadoDe(e, 1)).toBe(15);
    expect(listosEstimados(reloj(e, 10, 10), 1).get(l.id)).toBe(aLas(e, 10, 45));
  });

  it("en Secado: desde que pasó a secado más los minutos de secado del local", () => {
    const { e, l } = cargado(base(), { servicio: "premium" });
    const secando = pasarASecado(reloj(e, 10, 40), l.id);
    expect(listosEstimados(reloj(secando, 10, 50), 1).get(l.id)).toBe(aLas(e, 10, 55));
    const conVeinte = bien(editarMinutosSecado(secando, 1, "20"));
    expect(listosEstimados(reloj(conVeinte, 10, 50), 1).get(l.id)).toBe(aLas(e, 11, 0));
  });

  it("si ya se pasó de lo que tarda, no queda en el pasado: lo que falta es solo lo que sigue", () => {
    const { e, l } = cargado(base(), { servicio: "tradicional" });
    // Lleva 50 min lavando (tarda 30): termina ahora y le falta el secado.
    expect(listosEstimados(reloj(e, 10, 50), 1).get(l.id)).toBe(aLas(e, 11, 5));
    const secando = pasarASecado(reloj(e, 10, 40), l.id);
    expect(listosEstimados(reloj(secando, 11, 30), 1).get(l.id)).toBe(aLas(e, 11, 30));
  });

  it("en Esperando: espera que se libere un lugar (con los lugares del local), el que sale antes primero", () => {
    let e = { ...base(), locales: { ...base().locales, 1: { ...base().locales[1], lugares: 1 } } };
    const lavando = cargado(e, { servicio: "tradicional" }); // 10:00 → lava hasta 10:30
    const tarde = cargado(lavando.e, { servicio: "tradicional", salida: "15:00" });
    const antes = cargado(tarde.e, { servicio: "intermedio", salida: "12:00" }); // 40 min
    e = antes.e;
    expect(antes.l.esperando).toBe(true);
    const listos = listosEstimados(e, 1);
    expect(listos.get(lavando.l.id)).toBe(aLas(e, 10, 45));
    // Entra 10:30, lava 40 → 11:10, seca 15 → 11:25.
    expect(listos.get(antes.l.id)).toBe(aLas(e, 11, 25));
    // Entra 11:10, lava 30 → 11:40, seca → 11:55.
    expect(listos.get(tarde.l.id)).toBe(aLas(e, 11, 55));
  });

  it("da lo mismo con el mismo estado: sale de `ahora`, nunca del reloj de la máquina", () => {
    const { e } = cargado(base());
    expect([...listosEstimados(e, 1)]).toEqual([...listosEstimados(structuredClone(e), 1)]);
  });

  it("se calcula una vez por estado y local: todas las tarjetas del tablero usan la misma cuenta", () => {
    const { e } = cargado(base());
    expect(listosEstimados(e, 1)).toBe(listosEstimados(e, 1));
    expect(listosEstimados(reloj(e, 10, 5), 1)).not.toBe(listosEstimados(e, 1));
  });
});

describe("semáforo contra la hora de salida", () => {
  const listo = Date.UTC(2026, 0, 1, 17, 0);
  it.each([
    [10, "llega"],
    [30, "llega"],
    [9, "justo"],
    [0, "justo"],
    [-1, "noLlega"],
  ] as const)("con %i min de margen: %s", (margen, esperado) => {
    expect(semaforo(listo + margen * MINUTO, listo)).toBe(esperado);
  });
  it("sin hora de salida, sin semáforo", () => {
    expect(semaforo(undefined, listo)).toBeNull();
  });
  // El «listo ~» lleva los segundos de la carga; la tarjeta muestra minutos: «20:20 · listo ~20:20» es justo.
  it.each([
    [0, 30, "justo"],
    [1, 0, "noLlega"],
    [-10, 30, "llega"],
    [-9, 30, "justo"],
  ] as const)("con el listo %i min y %i s después de la salida, por minutos a la vista: %s", (min, seg, esperado) => {
    const salida = Date.UTC(2026, 0, 1, 20, 20);
    expect(semaforo(salida, salida + min * MINUTO + seg * 1000)).toBe(esperado);
  });
});

describe("Ajustes → Cupos: «Minutos de secado» (solo el dueño)", () => {
  it.each(["0", "121", "abc", "", "1.5"])("con «%s» no guarda y dice el rango", (valor) => {
    const e = base();
    expect(editarMinutosSecado(e, 1, valor)).toEqual({ ok: false, errores: { minutos: "Poné cuántos minutos tarda el secado, de 1 a 120." } });
  });
  it("de 1 a 120 se guarda en el local, sin tocar el otro", () => {
    const e = base();
    for (const [v, esperado] of [["1", 1], [" 120 ", 120], ["20", 20]] as const) {
      const r = bien(editarMinutosSecado(e, 1, v));
      expect(r.locales[1].minutosSecado).toBe(esperado);
      expect(r.locales[2]).toEqual(e.locales[2]);
    }
  });
  it("es un comando: forma, permisos (solo el dueño) y se aplica", () => {
    const e = base();
    const c = { id: "ms1", tipo: "editarMinutosSecado", datos: { local: 1, minutos: "25" }, hora: e.ahora, local: 1 } as Comando;
    expect(formaValida("editarMinutosSecado", c.datos)).toBe(true);
    expect(formaValida("editarMinutosSecado", { local: 1, minutos: 25 })).toBe(false);
    expect(formaValida("editarMinutosSecado", { local: 1, minutos: "25", otro: 1 })).toBe(false);
    expect(autorizar("dueno", e, c)).toBeNull();
    expect(autorizar(1, e, c)).toBe(SOLO_EL_DUENO);
    const r = intentar(e, c);
    expect(r.ok && r.estado.locales[1].minutosSecado).toBe(25);
  });
  it("«Minutos de secado» está en Ajustes → Local con el valor de hoy", () => {
    const html = renderToStaticMarkup(createElement(AjustesLocal, { estado: base(), local: 1, aplicar: () => null }));
    expect(texto(html)).toContain("Minutos de secado");
    expect(html).toContain('value="15"');
  });
});

describe("franja «Próximas salidas» (S3, 05)", () => {
  it("las que no se cobraron ni anularon, con hora, de la que sale antes a la que más tarde; sin hora no van", () => {
    const a = cargado(base(), { salida: "17:00", modelo: "Gol" });
    const b = cargado(a.e, { salida: "12:00", modelo: "Mobi" });
    const sinHora = cargado(b.e);
    const otroLocal = cargado(sinHora.e, { salida: "11:00", local: 2 });
    const det = cargado(otroLocal.e, { salida: "11:30", servicio: SERVICIO_DETAILING });
    const lista = proximasSalidas(det.e, 1);
    expect(lista.map((x) => x.lavado.id)).toEqual([b.l.id, a.l.id]);
    expect(lista[0]).toMatchObject({ etapa: "lavando", semaforo: "llega" });
  });
  it("listo (sin cobrar o cobrado) o anulado sale: queda en «Para retirar» (QA final, S6)", () => {
    const a = cargado(base(), { salida: "17:00" });
    const terminado = marcarListo(pasarASecado(a.e, a.l.id), a.l.id, false);
    expect(proximasSalidas(terminado, 1)).toEqual([]);
    expect(paraRetirar(terminado, 1)).toHaveLength(1);
    const cobrado = { ...terminado, lavados: terminado.lavados.map((l) => ({ ...l, cobro: { medio: "efectivo" as const, hora: terminado.ahora } })) };
    expect(proximasSalidas(cobrado, 1)).toEqual([]);
    const anulado = intentar(a.e, { id: "an", tipo: "anularLavado", datos: { lavadoId: a.l.id }, hora: a.e.ahora, local: 1 } as Comando);
    expect(anulado.ok && proximasSalidas(anulado.estado, 1)).toEqual([]);
  });
  it("un listo de otro día sin cobrar sigue en «Para retirar», no en la franja (QA final, S1 y S6)", () => {
    const a = cargado(base(), { salida: "17:00" });
    const terminado = marcarListo(pasarASecado(a.e, a.l.id), a.l.id, false);
    const otroDia = { ...terminado, ahora: terminado.ahora + 24 * 60 * MINUTO };
    expect(paraRetirar(otroDia, 1).map((l) => l.id)).toEqual([a.l.id]);
    expect(proximasSalidas(otroDia, 1)).toEqual([]);
  });
  it("en el tablero: hasta 5 con ícono + hora, patente y modelo, y «+N más»", () => {
    let e = base();
    for (const h of ["11:00", "11:30", "12:00", "12:30", "13:00", "13:30", "14:00"]) e = cargado(e, { salida: h, modelo: `M${h}` }).e;
    const html = renderToStaticMarkup(createElement(PantallaMostrador, { estado: e, hacer: () => {}, local: 1 }));
    const t = texto(seccion(html, "Próximas salidas"));
    expect(t).toContain("Próximas salidas");
    expect(t).toContain("M11:00");
    expect(t).toContain("M13:00");
    expect(t).not.toContain("M13:30");
    expect(t).toContain("+2 más");
  });
});

describe("tarjeta: un chip con ícono + hora; el «listo ~» en el título y a la vista en el celular", () => {
  it("dice la hora, la palabra del semáforo (para lector) y el listo estimado", () => {
    const { e, l } = cargado(base(), { salida: "10:50", modelo: "Corolla" });
    const html = renderToStaticMarkup(createElement(AutoAdentro, { lavado: l, estado: e, hacer: () => {} }));
    const t = texto(html);
    expect(t).toContain("10:50");
    expect(t).toContain("justo");
    expect(html).toContain('title="Sale 10:50 · listo ~10:45 · Justo"');
    expect(t).toContain("listo ~10:45");
    expect(t).not.toContain("sale 10:50");
  });
  it("el que espera en el local lleva su marca", () => {
    const { e, l } = cargado(base(), { salida: "10:45", esperaEnLocal: true });
    expect(l.esperaEnLocal).toBe(true);
    const t = texto(renderToStaticMarkup(createElement(AutoAdentro, { lavado: l, estado: e, hacer: () => {} })));
    expect(t).toContain("Espera en el local");
  });
});

describe("aviso de 30 min (S5)", () => {
  it("sale en 30 min o menos (o ya pasó) y sigue en cola o en Lavando; el más urgente primero", () => {
    const secando = cargado(base(), { salida: "10:10" });
    const a = cargado(pasarASecado(secando.e, secando.l.id), { salida: "10:30", modelo: "Corolla", patente: "AF964WP" });
    const b = cargado(a.e, { salida: "10:20" });
    const lejos = cargado(b.e, { salida: "10:31" });
    const e = lejos.e;
    const alertas = alertasSalida(e, 1);
    expect(alertas.map((x) => x.lavado.id)).toEqual([b.l.id, a.l.id]);
    expect(textoAlerta(alertas[1])).toBe("AF964WP Corolla sale 10:30 y sigue en Lavando");
    expect(alertas[1].aSecado).toBe(true);
    // Atrasado también avisa.
    expect(alertasSalida(reloj(e, 10, 35), 1).map((x) => x.lavado.id)).toEqual([b.l.id, a.l.id, lejos.l.id]);
  });
  it("con el secado lleno o en cola, no ofrece «A secado»", () => {
    let e: Estado = { ...base(), locales: { ...base().locales, 1: { ...base().locales[1], lugares: 1, cupos: { secado: 1, detailing: 1 } } } };
    const enSecado = cargado(e);
    e = pasarASecado(enSecado.e, enSecado.l.id);
    const lavando = cargado(e, { salida: "10:20" });
    const espera = cargado(lavando.e, { salida: "10:15" });
    const alertas = alertasSalida(espera.e, 1);
    expect(alertas.map((x) => [x.etapa, x.aSecado])).toEqual([["esperando", false], ["lavando", false]]);
    expect(textoAlerta(alertas[0])).toBe(`${espera.l.patente} sale 10:15 y sigue en cola`);
    expect(textoAlerta(alertas[1])).toBe(`${lavando.l.patente} sale 10:20 y sigue en Lavando`);
  });
  it("el WhatsApp al cliente dice a qué hora va a estar", () => {
    const a = cargado(base(), { salida: "10:30", nombre: "Sofía Paz", telefono: "3514441234" });
    const [alerta] = alertasSalida(a.e, 1);
    expect(textoDemora(a.e, alerta)).toBe(`¡Hola, Sofía! Tu auto ${a.l.patente} va a estar listo a las 10:45. Te avisamos apenas esté.`);
    expect(enlaceDemora(a.e, alerta)).toContain(`text=${encodeURIComponent(textoDemora(a.e, alerta))}`);
  });
  it("en el tablero: una línea con «A secado», «Avisar por WhatsApp» y «+N»", () => {
    const a = cargado(base(), { salida: "10:30", modelo: "Corolla", telefono: "3514441234" });
    const b = cargado(a.e, { salida: "10:20", telefono: "3514441235" });
    const html = renderToStaticMarkup(createElement(PantallaMostrador, { estado: b.e, hacer: () => {}, local: 1 }));
    const t = texto(seccion(html, "Salidas cerca"));
    expect(t).toContain(`${b.l.patente} sale 10:20 y sigue en Lavando`);
    expect(t).toContain("A secado");
    expect(t).toContain("Avisar por WhatsApp");
    expect(t).toContain("+1 más");
  });
});

describe("al cargar: «Puede estar» y horas rápidas (S4)", () => {
  it("con el tablero vacío: ahora + el servicio + el secado, redondeado a 5 min", () => {
    const e = reloj(base(), 16, 2);
    expect(hora(puedeEstar(e, 1, "tradicional"))).toBe("16:50"); // 16:47 → 16:50
  });
  it("con los lugares ocupados, cuenta la espera", () => {
    let e = { ...base(), locales: { ...base().locales, 1: { ...base().locales[1], lugares: 1 } } };
    e = cargado(e, { servicio: "tradicional" }).e; // libera 10:30
    expect(hora(puedeEstar(e, 1, "tradicional"))).toBe("11:15");
  });
  it("las rápidas: las dos horas redondas siguientes y la sugerencia + 1 h", () => {
    const e = base();
    expect(horasRapidas(aLas(e, 16, 20)).map((h) => [h.texto, hora(h.valor)])).toEqual([["17:00", "17:00"], ["18:00", "18:00"], ["+1 h", "17:20"]]);
    // Sin repetir: a las 17:00 en punto, +1 h es 18:00.
    expect(horasRapidas(aLas(e, 17, 0)).map((h) => hora(h.valor))).toEqual(["18:00", "19:00"]);
    // No pasa de hoy.
    expect(horasRapidas(aLas(e, 22, 30)).map((h) => hora(h.valor))).toEqual(["23:00", "23:30"]);
  });
  it("no pasa de hoy: si no llega antes de medianoche, sugiere 23:59 y el formulario lo dice", () => {
    const e = reloj(base(), 23, 30);
    const tope = aLas(e, 23, 59);
    expect(puedeEstar(e, 1, "tradicional")).toBe(tope); // 23:30 + 30 + 15 = 00:15 de mañana
    expect(puedeEstar(reloj(base(), 23, 57), 1, null)).toBe(aLas(e, 23, 59)); // redondear no salta a mañana
    const html = renderToStaticMarkup(createElement(FormularioAuto, { estado: e, hacer: () => {}, local: 1, borrador: borrador({ servicio: "tradicional" }), alCargar: () => {} }));
    expect(texto(html)).toContain("Hoy no llega antes de medianoche: la sugerencia queda en 23:59.");
    // Más temprano no aparece.
    const temprano = renderToStaticMarkup(createElement(FormularioAuto, { estado: base(), hacer: () => {}, local: 1, borrador: borrador({ servicio: "tradicional" }), alCargar: () => {} }));
    expect(texto(temprano)).not.toContain("medianoche");
  });
  it("el formulario pregunta la hora abajo de Servicio, con la sugerencia, las rápidas y «Espera en el local»", () => {
    const e = base();
    const b = borrador({ servicio: "tradicional" });
    const html = renderToStaticMarkup(createElement(FormularioAuto, { estado: e, hacer: () => {}, local: 1, borrador: b, alCargar: () => {} }));
    const t = texto(html);
    expect(t.indexOf("Servicio")).toBeLessThan(t.indexOf("¿A qué hora lo retira?"));
    expect(t).toContain("Puede estar 10:45");
    expect(t).toContain("Usar");
    expect(t).toContain("11:00");
    expect(t).toContain("12:00");
    expect(t).toContain("+1 h");
    expect(t).toContain("Espera en el local");
  });
});

describe("hora obligatoria (S6): solo para lo nuevo", () => {
  const sinHora = () => pedir("cargarAuto", datos());
  it("un auto nuevo sin hora y sin «Espera en el local» no entra, y lo dice", () => {
    const e = base();
    expect(ERROR_HORA_OBLIGATORIA).toBe("Poné a qué hora lo retira, o tocá \"Espera en el local\".");
    expect(admitir(e, sinHora())).toBe(ERROR_HORA_OBLIGATORIA);
    expect(probar(e, sinHora())).toEqual({ ok: false, errores: { lavado: ERROR_HORA_OBLIGATORIA } });
    expect(admitir(e, pedir("cargarAuto", datos({ salida: "  " })))).toBe(ERROR_HORA_OBLIGATORIA);
  });
  it("con hora entra, también esperando en el local (va con la hora sugerida)", () => {
    const e = base();
    expect(admitir(e, pedir("cargarAuto", datos({ salida: "18:00" })))).toBeNull();
    expect(admitir(e, pedir("cargarAuto", datos({ salida: "10:45", esperaEnLocal: true })))).toBeNull();
  });
  it("«Espera en el local» sin hora no entra: quedaría sin semáforo ni aviso", () => {
    const e = base();
    const p = pedir("cargarAuto", datos({ esperaEnLocal: true }));
    expect(admitir(e, p)).toBe(ERROR_HORA_OBLIGATORIA);
    expect(probar(e, p)).toEqual({ ok: false, errores: { lavado: ERROR_HORA_OBLIGATORIA } });
    expect(admitir(e, pedir("cargarAuto", datos({ esperaEnLocal: true, salida: " " })))).toBe(ERROR_HORA_OBLIGATORIA);
  });
  it("en el formulario, solo la falta de hora va al campo de hora; otro motivo se muestra aparte", () => {
    const e = base();
    const d = datos({ patente: "" });
    const sinHora = erroresDelRechazo(e, d, { lavado: ERROR_HORA_OBLIGATORIA });
    expect(sinHora.motivo).toBeNull();
    expect(sinHora.campos.salida).toBe(ERROR_HORA_OBLIGATORIA);
    expect(sinHora.campos.patente).toBeTruthy();
    const otra = erroresDelRechazo(e, d, { lavado: "Otra regla." });
    expect(otra).toEqual({ campos: {}, motivo: "Otra regla." });
    expect(erroresDelRechazo(e, d, { patente: "Mal." })).toEqual({ campos: { patente: "Mal." }, motivo: null });
  });
  it("el detailing (puede quedarse días) no la pide", () => {
    expect(admitir(base(), pedir("cargarAuto", datos({ servicio: SERVICIO_DETAILING })))).toBeNull();
    expect(admitir(base(), pedir("cargarAuto", datos({ detailing: true })))).toBeNull();
  });
  it("el reductor no la mira: una carga aceptada sin hora se sigue aplicando", () => {
    const e = base();
    const r = intentar(e, { id: "c1", tipo: "cargarAuto", datos: datos(), hora: e.ahora, local: 1 } as Comando);
    expect(r.ok).toBe(true);
  });
  it("la forma acepta «Espera en el local» (booleano) y nada más raro", () => {
    expect(formaValida("cargarAuto", { ...datos({ salida: "10:45" }), esperaEnLocal: true })).toBe(true);
    expect(formaValida("cargarAuto", { ...datos(), esperaEnLocal: "si" })).toBe(false);
  });
  it("cargas aceptadas antes de la hora obligatoria (sin hora) se siguen reaplicando", async () => {
    const e = base();
    const h = e.ahora + 60_000;
    const id = "44444444-4444-4444-8444-444444444444";
    const cmds = [
      { id, tipo: "cargarAuto", datos: { patente: "AB123CD", telefono: "3515551234", servicio: "tradicional", local: 1, nombre: "Rita" } },
      { id: "55555555-5555-4555-8555-555555555555", tipo: "pasarASecado", datos: { lavadoId: id } },
    ].map((c, i) => ({ ...c, seq: i + 1, hora: new Date(h + i * 60_000), local: 1, usuarioId: "u1" }));
    const { estado } = await cargarEstado({ ultimaInstantanea: async () => ({ seq: 0, estado: e }), aceptadasDesde: async () => cmds } as never);
    expect(estado.fallidas).toBeUndefined();
    expect(estado.lavados.find((l) => l.id === id)?.secado).toBe(h + 60_000);
  });
});

/** El HTML de la sección con ese nombre (aria-label). */
function seccion(html: string, nombre: string) {
  const m = new RegExp(`<section aria-label="${nombre}"[\\s\\S]*?</section>`).exec(html);
  if (!m) throw new Error(`no está la sección «${nombre}»`);
  return m[0];
}

function bien<T>(r: { ok: true; estado: T } | { ok: false; errores: unknown }): T {
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
}

/** Un borrador fijo, como lo da `useBorradorAuto` (sin React). */
function borrador(cambio: Record<string, unknown> = {}) {
  const nada = () => {};
  return {
    patente: "", telefono: "", servicio: null, extras: [], nota: "", nombre: "", modelo: "", salida: "", esperaEnLocal: false,
    masAbierto: false, errores: {}, conocido: undefined, ultimo: undefined, porTelefono: [], guardado: "", aMedias: "", primerCampo: "",
    escribirPatente: nada, escribirTelefono: nada, escribirNombre: nada, setModelo: nada, setSalida: nada, setEsperaEnLocal: nada,
    setServicio: nada, setExtras: nada, setNota: nada, setMasAbierto: nada, setErrores: nada, vaciar: nada, ...cambio,
  } as never;
}
