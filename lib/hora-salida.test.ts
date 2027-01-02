// Hora de salida que organiza el día (odd/tasks/hora-salida.md, S1–S7, la «franja simple» 05):
// estimación «listo ~», semáforo, aviso de demora, sugerencia al cargar
// y hora obligatoria (solo para lo nuevo, en `admitir`; lo guardado se reaplica igual).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AjustesLocal } from "@/components/AjustesLocal";
import { FormularioAuto, erroresDelRechazo } from "@/components/FormularioAuto";
import { cargarAuto, pasarASecado, type DatosAuto } from "./acciones";
import { admitir, intentar, pedir, probar, type Comando } from "./comandos";
import { SERVICIO_DETAILING } from "./detailing";
import {
  ERROR_HORA_OBLIGATORIA,
  MINUTOS_SECADO,
  editarMinutosSecado,
  enlaceDemora,
  horasRapidas,
  listosEstimados,
  minutosSecadoDe,
  puedeEstar,
  semaforo,
  textoDemora,
} from "./estimacion";
import { MINUTO, hora, inicioDelDia } from "./formato";
import { vacio } from "./pruebas/locales";
import { formaValida } from "./servidor/forma";
import { DE_OTRO_LOCAL, autorizar } from "./servidor/permisos";
import { cargarEstado } from "./servidor/comandos";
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
    [9, "llega"],
    [0, "llega"],
    [-1, "noLlega"],
  ] as const)("con %i min de margen: %s", (margen, esperado) => {
    expect(semaforo(listo + margen * MINUTO, listo)).toBe(esperado);
  });
  it("sin hora de salida, sin semáforo", () => {
    expect(semaforo(undefined, listo)).toBeNull();
  });
  // El «listo ~» lleva los segundos de la carga; la tarjeta muestra minutos: «20:20 · listo ~20:20» llega.
  it.each([
    [0, 30, "llega"],
    [1, 0, "noLlega"],
    [-10, 30, "llega"],
    [-9, 30, "llega"],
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
  it("es un comando: forma, permisos (el dueño y el encargado de ese local) y se aplica", () => {
    const e = base();
    const c = { id: "ms1", tipo: "editarMinutosSecado", datos: { local: 1, minutos: "25" }, hora: e.ahora, local: 1 } as Comando;
    expect(formaValida("editarMinutosSecado", c.datos)).toBe(true);
    expect(formaValida("editarMinutosSecado", { local: 1, minutos: 25 })).toBe(false);
    expect(formaValida("editarMinutosSecado", { local: 1, minutos: "25", otro: 1 })).toBe(false);
    expect(autorizar("dueno", e, c)).toBeNull();
    expect(autorizar(1, e, c)).toBeNull();
    expect(autorizar(2, e, c)).toBe(DE_OTRO_LOCAL);
    const r = intentar(e, c);
    expect(r.ok && r.estado.locales[1].minutosSecado).toBe(25);
  });
  it("«Minutos de secado» está en Ajustes → Local con el valor de hoy", () => {
    const html = renderToStaticMarkup(createElement(AjustesLocal, { estado: base(), local: 1, aplicar: () => null }));
    expect(texto(html)).toContain("Minutos de secado");
    expect(html).toContain('value="15"');
  });
});

describe("aviso de demora", () => {
  it("el WhatsApp al cliente dice a qué hora va a estar", () => {
    const a = cargado(base(), { salida: "10:30", nombre: "Sofía Paz", telefono: "3514441234" });
    const demora = { lavado: a.l, listo: aLas(a.e, 10, 45) };
    expect(textoDemora(a.e, demora)).toBe(`¡Hola, Sofía! Tu vehículo ${a.l.patente} va a estar listo a las 10:45. Te avisamos apenas esté.`);
    expect(enlaceDemora(a.e, demora)).toContain(`text=${encodeURIComponent(textoDemora(a.e, demora))}`);
  });
});

describe("al cargar: «Puede estar» y horas rápidas (S4)", () => {
  it("con el tablero vacío: ahora + el servicio + el secado + 15 de margen, redondeado a 5 min", () => {
    const e = reloj(base(), 16, 2);
    expect(hora(puedeEstar(e, 1, "tradicional"))).toBe("17:05"); // 17:02 → 17:05
  });
  it("con los lugares ocupados, cuenta la espera", () => {
    let e = { ...base(), locales: { ...base().locales, 1: { ...base().locales[1], lugares: 1 } } };
    e = cargado(e, { servicio: "tradicional" }).e; // libera 10:30
    expect(hora(puedeEstar(e, 1, "tradicional"))).toBe("11:30");
  });
  it("las rápidas: las dos horas redondas siguientes, sin pasar de hoy", () => {
    const e = base();
    expect(horasRapidas(aLas(e, 16, 20)).map(hora)).toEqual(["17:00", "18:00"]);
    expect(horasRapidas(aLas(e, 17, 0)).map(hora)).toEqual(["18:00", "19:00"]);
    expect(horasRapidas(aLas(e, 22, 30)).map(hora)).toEqual(["23:00"]);
  });
  it("no pasa de hoy: si no llega antes de medianoche, sugiere 23:59 y el formulario lo dice", () => {
    const e = reloj(base(), 23, 30);
    const tope = aLas(e, 23, 59);
    expect(puedeEstar(e, 1, "tradicional")).toBe(tope); // 23:30 + 30 + 15 + 15 = 00:30 de mañana
    expect(puedeEstar(reloj(base(), 23, 57), 1, null)).toBe(aLas(e, 23, 59)); // redondear no salta a mañana
    const html = renderToStaticMarkup(createElement(FormularioAuto, { estado: e, hacer: () => {}, local: 1, borrador: borrador({ servicio: "tradicional" }), alCargar: () => {} }));
    expect(texto(html)).toContain("Hoy no llega antes de medianoche: la sugerencia queda en 23:59.");
    // Más temprano no aparece.
    const temprano = renderToStaticMarkup(createElement(FormularioAuto, { estado: base(), hacer: () => {}, local: 1, borrador: borrador({ servicio: "tradicional" }), alCargar: () => {} }));
    expect(texto(temprano)).not.toContain("medianoche");
  });
  it("el formulario pregunta la hora con los datos, antes de Servicio (cola-y-carga, S3), con la sugerencia, las rápidas y «Espera en el local»", () => {
    const e = base();
    const b = borrador({ servicio: "tradicional" });
    const html = renderToStaticMarkup(createElement(FormularioAuto, { estado: e, hacer: () => {}, local: 1, borrador: b, alCargar: () => {} }));
    const t = texto(html);
    expect(t.indexOf("Hora de retiro")).toBeLessThan(t.indexOf("Servicio"));
    expect(t).toContain("Puede estar 11:00");
    expect(t).toContain("12:00");
    expect(t).toContain("13:00");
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
