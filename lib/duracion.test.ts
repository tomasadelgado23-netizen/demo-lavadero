// Los autos cargados con una duración (el campo estuvo unas horas el 30/12/2026 y
// se sacó: en el local no les servía). La siguen llevando guardada: reemplaza al
// promedio de su servicio.
import { describe, expect, it } from "vitest";
import { cargarAuto, pasarASecado, type DatosAuto } from "./acciones";
import { cambiarServicio } from "./acciones/cambiar-servicio";
import { terminarTodos } from "./acciones/cierre";
import { ERROR_DURACION, ERROR_DURACION_DETAILING, listoDe, puedeEstar, semaforo } from "./estimacion";
import { admitir, intentar, pedir, probar, type Comando } from "./comandos";
import { SERVICIO_DETAILING } from "./detailing";
import { MINUTO, hora, inicioDelDia } from "./formato";
import { vacio } from "./pruebas/locales";
import { cargarEstado } from "./servidor/comandos";
import { formaValida } from "./servidor/forma";
import { enlaceDeDemora, horaDeSalida } from "./tablero";
import type { Estado, Lavado } from "./tipos";

const DIA_0 = inicioDelDia(vacio().ahora);
const a = (h: number, m = 0) => DIA_0 + (h * 60 + m) * MINUTO;
/** A las 10:00, sin nadie adentro, con `lugares` de lavado. El secado, 15. */
function base(lugares = 3): Estado {
  const e = vacio();
  return { ...e, ahora: a(10), locales: { ...e.locales, 1: { ...e.locales[1], lugares } } };
}
const reloj = (e: Estado, h: number, m = 0): Estado => ({ ...e, ahora: a(h, m) });
const conSecado = (e: Estado, minutosSecado: number): Estado => ({ ...e, locales: { ...e.locales, 1: { ...e.locales[1], minutosSecado } } });
let n = 0;
const datos = (cambio: Partial<DatosAuto> = {}): DatosAuto => {
  const k = 100 + n++;
  return { patente: `AD${k}UR`, telefono: `3515550${k}`, servicio: "tradicional", local: 1, nombre: `Cliente ${k}`, salida: "18:00", ...cambio };
};
function cargado(e: Estado, cambio: Partial<DatosAuto> = {}) {
  const r = cargarAuto(e, datos(cambio));
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, l: r.estado.lavados.at(-1) as Lavado };
}
const listo = (e: Estado, l: Lavado) => hora(listoDe(e, e.lavados.find((x) => x.id === l.id) as Lavado) as number);
const cerrado = (e: Estado, l: Lavado) => terminarTodos(e, false).lavados.find((x) => x.id === l.id) as Lavado;

describe("la hora posible con esa duración", () => {
  it("con lugar: ahora más la duración, que ya incluye el secado, y 15 de margen, de 5 en 5", () => {
    expect(hora(puedeEstar(base(), 1, "tradicional", 90))).toBe("11:45");
    expect(hora(puedeEstar(base(), 1, null, 90))).toBe("11:45");
    expect(hora(puedeEstar(reloj(base(), 10, 2), 1, "premium", 30))).toBe("10:50");
    expect(hora(puedeEstar(conSecado(base(), 40), 1, "premium", 30))).toBe("10:45");
  });
  it("sin lugar: desde que se libera uno, contando la fila", () => {
    const uno = cargado(base(1), { servicio: "tradicional" }).e; // libera 10:30
    expect(hora(puedeEstar(uno, 1, "tradicional", 90))).toBe("12:15");
    const dos = cargado(uno, { servicio: "intermedio" }).e; // de 10:30 a 11:10
    expect(hora(puedeEstar(dos, 1, null, 60))).toBe("12:25");
  });
  it("nunca pasa de 23:59", () => {
    const tarde = reloj(base(), 22, 30);
    expect(puedeEstar(tarde, 1, null, 180)).toBe(a(23, 59));
  });
  it("sin duración, «Puede estar» da lo de siempre", () => {
    expect(hora(puedeEstar(base(), 1, "tradicional"))).toBe("11:00");
    expect(puedeEstar(base(), 1, null)).toBe(a(10));
  });
});

describe("S4: la duración reemplaza al promedio de su servicio", () => {
  it("se guarda en el auto, en minutos; sin duración, no aparece el dato", () => {
    expect(cargado(base(), { duracion: 90 }).l.duracion).toBe(90);
    expect(cargado(base()).l).not.toHaveProperty("duracion");
  });
  it("listo estimado y semáforo", () => {
    const { e, l } = cargado(base(), { duracion: 90, salida: "11:30" });
    expect(listo(e, l)).toBe("11:30");
    expect(listo(reloj(e, 11), l)).toBe("11:30");
    expect(semaforo(l.salida, listoDe(e, l) as number)).toBe("llega");
    // Pasó la hora de secarlo y sigue en Lavando: como hoy, le falta el secado.
    expect(listo(reloj(e, 11, 20), l)).toBe("11:35");
  });
  it("el que espera y los que vienen atrás: el lugar se ocupa hasta la duración menos el secado", () => {
    const uno = cargado(base(1), { duracion: 90 }); // lugar hasta 11:15
    const dos = cargado(uno.e, { duracion: 60, salida: "12:15" }); // hasta 12:00, listo 12:15
    const tres = cargado(dos.e, { salida: "13:00" }); // 30 + 15
    expect(dos.l.esperando).toBe(true);
    expect([listo(tres.e, uno.l), listo(tres.e, dos.l), listo(tres.e, tres.l)]).toEqual(["11:30", "12:15", "12:45"]);
  });
  it("más corta que el secado: el lugar no se ocupa y el auto está a la duración, sin correrse", () => {
    const { e, l } = cargado(conSecado(base(1), 30), { duracion: 30 });
    expect(listo(e, l)).toBe("10:30");
    expect(listo(reloj(e, 10, 12), l)).toBe("10:30");
    expect(listo(reloj(e, 10, 50), l)).toBe("10:50");
    expect(hora(puedeEstar(e, 1, null, 60))).toBe("11:15");
  });
  it("con un secado más largo que la duración, tampoco se corre", () => {
    const { e, l } = cargado(conSecado(base(1), 40), { duracion: 30 });
    expect(listo(e, l)).toBe("10:30");
    expect(listo(reloj(e, 10, 12), l)).toBe("10:30");
  });
  it("en Secado, lo de hoy: desde que pasó más el secado del local", () => {
    const { e, l } = cargado(base(), { duracion: 90 });
    expect(listo(pasarASecado(reloj(e, 10, 40), l.id), l)).toBe("10:55");
  });
  it("el WhatsApp de demora usa esa hora; la tarjeta muestra la de retiro, como siempre", () => {
    const { e, l } = cargado(base(), { duracion: 120, salida: "11:00" });
    expect(horaDeSalida(e, l)).toEqual({ hora: "11:00", dia: null, semaforo: "noLlega", enPalabras: "sale 11:00, no llega" });
    expect(decodeURIComponent(enlaceDeDemora(e, l) as string)).toContain("va a estar listo a las 12:00");
  });
  it("el cierre: listo a la duración; el que espera entra cuando se libera el lugar", () => {
    const uno = cargado(base(1), { duracion: 90 });
    expect(cerrado(reloj(uno.e, 21), uno.l).listo).toBe(a(11, 30));
    const dos = cargado(uno.e, { duracion: 60 });
    const tarde = reloj(dos.e, 11); // el cierre visto desde las 11
    expect(cerrado(tarde, dos.l)).toMatchObject({ empezo: a(11, 15), listo: a(12, 15) });
    const sin = cargado(base());
    expect(cerrado(reloj(sin.e, 21), sin.l).listo).toBe(a(10, 30));
  });
  it("el cierre nunca pasa de las 21", () => {
    const { e, l } = cargado(reloj(base(), 20), { duracion: 180 });
    expect(cerrado(reloj(e, 21), l).listo).toBe(a(21));
  });
});

describe("S6: cambiar el servicio y Detailing", () => {
  it("otro servicio saca la duración y deja la hora de retiro; solo otro adicional, no", () => {
    const { e, l } = cargado(base(), { duracion: 180, salida: "13:00" });
    const otro = cambiarServicio(e, l.id, "premium", []);
    if (!otro.ok) throw new Error();
    expect(otro.estado.lavados[0]).not.toHaveProperty("duracion");
    expect(otro.estado.lavados[0].salida).toBe(a(13));
    expect(listo(otro.estado, l)).toBe("11:05");
    const extra = cambiarServicio(e, l.id, "tradicional", ["motor"]);
    expect(extra.ok && extra.estado.lavados[0].duracion).toBe(180);
  });
  it("Detailing no la acepta", () => {
    for (const d of [datos({ servicio: SERVICIO_DETAILING, duracion: 60 }), datos({ detailing: true, duracion: 60 })]) {
      expect(admitir(base(), pedir("cargarAuto", d))).toBe(ERROR_DURACION_DETAILING);
      expect(cargado(base(), d).l).not.toHaveProperty("duracion");
    }
  });
});

describe("S7: qué se acepta", () => {
  it.each([1, 90, 720])("%i entra", (duracion) => {
    expect(admitir(base(), pedir("cargarAuto", datos({ duracion })))).toBeNull();
  });
  it.each([0, -5, 1.5, 721])("%d no entra, lo dice y no cambia nada", (duracion) => {
    const e = base();
    const copia = structuredClone(e);
    const p = pedir("cargarAuto", datos({ duracion }));
    expect(ERROR_DURACION).toBe("La duración va en minutos enteros, de 1 a 720.");
    expect(admitir(e, p)).toBe(ERROR_DURACION);
    expect(probar(e, p)).toEqual({ ok: false, errores: { lavado: ERROR_DURACION } });
    expect(e).toEqual(copia);
  });
  it("la forma: un número, opcional", () => {
    expect(formaValida("cargarAuto", datos({ duracion: 90 }))).toBe(true);
    expect(formaValida("cargarAuto", datos())).toBe(true);
    for (const duracion of ["90", null, NaN]) expect(formaValida("cargarAuto", { ...datos(), duracion })).toBe(false);
  });
  it("el reductor no mira el rango", () => {
    const e = base();
    expect(intentar(e, { id: "c1", tipo: "cargarAuto", datos: datos({ duracion: 900 }), hora: e.ahora, local: 1 } as Comando).ok).toBe(true);
  });
});

it("lo guardado antes se rearma igual: instantánea y comandos sin duración", async () => {
  const antes = cargado(base(1));
  const id = "44444444-4444-4444-8444-444444444444";
  const viejo = datos({ salida: undefined });
  const cmds = [
    { id, tipo: "cargarAuto", datos: viejo },
    { id: "55555555-5555-4555-8555-555555555555", tipo: "cambiarServicio", datos: { lavadoId: id, servicio: "premium", extras: [] } },
  ].map((c, i) => ({ ...c, seq: i + 1, hora: new Date(a(10, 5 + i)), local: 1, usuarioId: "u1" }));
  const { estado } = await cargarEstado({ ultimaInstantanea: async () => ({ seq: 0, estado: structuredClone(antes.e) }), aceptadasDesde: async () => cmds } as never);
  expect(estado.fallidas).toBeUndefined();
  expect(estado.lavados[0]).toEqual(antes.l);
  expect(estado.lavados[1]).toEqual({
    id, clienteId: `${id}:cliente`, patente: viejo.patente, local: 1, servicio: "premium", extras: [], importe: 58000,
    entro: a(10, 5), esperando: true, listo: null, cobro: null,
  });
  expect([listo(estado, antes.l), listo(estado, estado.lavados[1])]).toEqual(["10:45", "11:35"]);
});
