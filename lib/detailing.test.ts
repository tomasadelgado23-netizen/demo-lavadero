// Reunión del 16/12, S3: Detailing. Pestaña aparte, se carga con el mismo
// formulario (servicio «Detailing»), tiene su cupo (1 por defecto), puede
// quedarse días y se cobra como cualquier lavado. El cierre del día no lo termina.
import { describe, expect, it } from "vitest";
import { cargarAuto, cerrarDia, cobrar, editarCupos, pasarASecado, type DatosAuto } from "./acciones";
import { adelantarDias } from "./pruebas/adelantar";
import { chatDe, cierreDelDia, paraRetirar, sinCobrar } from "./consultas";
import {
  SERVICIO_DETAILING,
  avisoDetailingLleno,
  detailingEn,
  detailingLibre,
  diaDeDetailing,
  esperandoDetailing,
  textoDias,
  textoIngreso,
} from "./detailing";
import { cuposDe, textoCupo } from "./etapas";
import { DIA, MINUTO, inicioDelDia } from "./formato";
import { esperandoEn, estadoDe, lavandoEn, lugaresLibres } from "./lugares";
import { CATALOGO_INICIAL, servicioDe } from "./negocio";
import { HOY, vacio } from "./pruebas/locales";
import { cargaVarios, de } from "./pruebas/lugares";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado } from "./tipos";
import { secarYListo } from "./pruebas/listo";

let n = 0;
function cargado(e: Estado, cambio: Partial<DatosAuto> = {}) {
  const k = n++;
  const r = cargarAuto(e, {
    patente: `AD${String(100 + k).padStart(3, "0")}TL`, telefono: `35155540${String(k % 100).padStart(2, "0")}`,
    servicio: SERVICIO_DETAILING, local: 1, nombre: `Cliente ${k}`, ...cambio,
  });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, l: r.estado.lavados.at(-1) as Lavado, esperando: r.esperando };
}
const ids = (ls: Lavado[]) => ls.map((l) => l.id);

describe("cargar un auto de detailing (S3)", () => {
  it("el catálogo ofrece el servicio «Detailing» con su precio", () => {
    const s = servicioDe(CATALOGO_INICIAL, SERVICIO_DETAILING);
    expect(s).toMatchObject({ nombre: "Detailing", activo: true });
    expect(s?.precio).toBeGreaterThan(servicioDe(CATALOGO_INICIAL, "superPremium")?.precio ?? Infinity);
  });

  it("con el servicio «Detailing» va a su sección, con su precio, y no ocupa lugar de lavado", () => {
    const { e, l, esperando } = cargado(vacio());
    expect(l.detailing).toBe(true);
    expect(esperando).toBe(false);
    expect(l.importe).toBe(servicioDe(CATALOGO_INICIAL, SERVICIO_DETAILING)?.precio);
    expect(ids(detailingEn(e, 1))).toEqual([l.id]);
    expect(lavandoEn(e, 1)).toEqual([]);
    expect(lugaresLibres(e, 1)).toBe(3);
  });

  it("marcando detailing, cualquier servicio va a su sección", () => {
    const { e, l } = cargado(vacio(), { servicio: "premium", detailing: true });
    expect(l.detailing).toBe(true);
    expect(ids(detailingEn(e, 1))).toEqual([l.id]);
  });

  it("un lavado común no es detailing", () => {
    const { e, l } = cargado(vacio(), { servicio: "tradicional" });
    expect("detailing" in l).toBe(false);
    expect(detailingEn(e, 1)).toEqual([]);
  });

  it("con el lavado lleno, el de detailing entra igual: tiene su propio cupo", () => {
    const { e } = cargaVarios(vacio(), 1, 3);
    expect(lugaresLibres(e, 1)).toBe(0);
    const d = cargado(e);
    expect(d.esperando).toBe(false);
    expect(ids(detailingEn(d.e, 1))).toEqual([d.l.id]);
    expect(esperandoEn(d.e, 1)).toHaveLength(0);
  });
});

describe("cupo de detailing (S3, S4)", () => {
  it("por defecto entra 1: «1 de 1»; el segundo queda esperando en la sección", () => {
    const a = cargado(vacio());
    expect(cuposDe(a.e, 1).detailing).toBe(1);
    expect(textoCupo(detailingEn(a.e, 1).length, cuposDe(a.e, 1).detailing)).toBe("1 de 1");
    expect(detailingLibre(a.e, 1)).toBe(0);
    const b = cargado(a.e);
    expect(b.esperando).toBe(true);
    expect(estadoDe(b.l)).toBe("esperando");
    expect(ids(detailingEn(b.e, 1))).toEqual([a.l.id]);
    expect(ids(esperandoDetailing(b.e, 1))).toEqual([b.l.id]);
    // No se mezcla con la fila del lavado.
    expect(esperandoEn(b.e, 1)).toEqual([]);
  });

  it("antes de cargar avisa que está lleno; con lugar, nada", () => {
    expect(avisoDetailingLleno(vacio(), 1)).toBeNull();
    expect(avisoDetailingLleno(cargado(vacio()).e, 1)).toBe("Detailing lleno (1 de 1): el que cargues queda esperando.");
  });

  it("cada local tiene su cupo", () => {
    const a = cargado(vacio());
    expect(cargado(a.e, { local: 2 }).esperando).toBe(false);
  });

  it("con cupo 2 entran dos", () => {
    const r = editarCupos(vacio(), 1, { secado: "4", detailing: "2" });
    if (!r.ok) throw new Error("no guardó");
    const a = cargado(r.estado);
    const b = cargado(a.e);
    expect(b.esperando).toBe(false);
    expect(ids(detailingEn(b.e, 1))).toEqual([a.l.id, b.l.id]);
  });

  it("al liberarse el lugar entra el que se retira antes y, sin hora, el que llegó primero", () => {
    const a = cargado(vacio());
    const sinHora = cargado(a.e);
    const conHora = cargado(sinHora.e, { salida: "19:00" });
    const r = secarYListo(conHora.e, a.l.id);
    expect(estadoDe(de(r, conHora.l.id))).toBe("lavando");
    expect(de(r, conHora.l.id).empezo).toBe(r.ahora);
    expect(ids(detailingEn(r, 1))).toEqual([conHora.l.id]);
    expect(ids(esperandoDetailing(r, 1))).toEqual([sinHora.l.id]);
  });

  it("al que espera no se le toca Listo, y el de detailing no pasa a secado", () => {
    const a = cargado(vacio());
    const b = cargado(a.e);
    expect(secarYListo(b.e, b.l.id)).toBe(b.e);
    expect(pasarASecado(b.e, a.l.id)).toBe(b.e);
  });
});

describe("fecha de ingreso y días transcurridos (S3)", () => {
  it("el día que entró es el día 1; dos días después, el día 3", () => {
    const { e, l } = cargado(vacio());
    expect(diaDeDetailing(l, e.ahora)).toBe(1);
    expect(diaDeDetailing(l, e.ahora + 2 * DIA)).toBe(3);
    expect(textoDias(1)).toBe("Día 1");
    expect(textoDias(3)).toBe("Día 3");
  });

  it("dice qué día y a qué hora entró", () => {
    const l = { entro: Date.UTC(2026, 11, 6, 10, 15) } as Lavado;
    expect(textoIngreso(l)).toBe("entró domingo 6/12, 10:15");
  });
});

describe("listo, aviso y cobro del detailing (S2, S3)", () => {
  it("«Listo y avisar»: sale el WhatsApp y queda para retirar", () => {
    const { e, l } = cargado(vacio());
    const r = secarYListo(e, l.id, true);
    expect(de(r, l.id).avisado).toBe(true);
    expect(chatDe(r, 1, l.clienteId).at(-1)?.de).toBe("bot");
    expect(detailingEn(r, 1)).toEqual([]);
    expect(ids(paraRetirar(r, 1))).toEqual([l.id]);
  });

  it("«Listo sin avisar»: no sale ningún mensaje", () => {
    const { e, l } = cargado(vacio());
    const r = secarYListo(e, l.id, false);
    expect(de(r, l.id).avisado).toBe(false);
    expect(chatDe(r, 1, l.clienteId)).toEqual(chatDe(e, 1, l.clienteId));
  });

  it("se cobra como cualquier lavado y suma en la caja", () => {
    const { e, l } = cargado(vacio());
    const listo = secarYListo(e, l.id);
    expect(ids(sinCobrar(listo, 1))).toEqual([l.id]);
    const r = cobrar(listo, l.id, "efectivo");
    expect(de(r, l.id).cobro?.medio).toBe("efectivo");
    expect(cierreDelDia(r).locales[0].porMedio.efectivo).toBe(cierreDelDia(listo).locales[0].porMedio.efectivo + l.importe);
  });
});

describe("el detailing pasa los días (S3)", () => {
  it("el cierre de las 21 no lo termina: sigue en su sección", () => {
    const a = cargado(vacio());
    const b = cargado(a.e);
    const cerrado = cerrarDia(b.e, true);
    expect(de(cerrado, a.l.id).listo).toBeNull();
    expect(de(cerrado, b.l.id).listo).toBeNull();
    expect(ids(detailingEn(cerrado, 1))).toEqual([a.l.id]);
    expect(ids(esperandoDetailing(cerrado, 1))).toEqual([b.l.id]);
  });

  it("al pasar los días sigue adentro y cuenta los días", () => {
    const { e, l } = cargado(vacio());
    const r = adelantarDias(e, 2);
    expect(de(r, l.id).listo).toBeNull();
    expect(ids(detailingEn(r, 1))).toEqual([l.id]);
    expect(diaDeDetailing(de(r, l.id), r.ahora)).toBe(3);
  });

  it("mientras está en detailing, ese auto no aparece lavándose en los días que se arman", () => {
    const e = crearSemilla(HOY);
    const [d] = detailingEn(e, 1);
    const r = adelantarDias(e, 1);
    expect(r.lavados.filter((l) => l.patente === d.patente && l.listo === null)).toHaveLength(1);
    expect(r.lavados.filter((l) => l.patente === d.patente && l.entro > e.ahora)).toHaveLength(0);
  });
});

describe("la semilla trae un detailing (S3)", () => {
  it("un auto en detailing que entró hace dos días: va por el día 3", () => {
    const e = crearSemilla(HOY);
    const adentro = e.lavados.filter((l) => l.detailing && l.listo === null);
    expect(adentro).toHaveLength(1);
    const [d] = adentro;
    expect(inicioDelDia(d.entro)).toBe(HOY - 2 * DIA);
    expect(d.servicio).toBe(SERVICIO_DETAILING);
    expect(ids(detailingEn(e, d.local))).toEqual([d.id]);
    expect(diaDeDetailing(d, e.ahora)).toBe(3);
    // Su patente no está también adentro en el lavado de hoy.
    expect(e.lavados.filter((l) => l.patente === d.patente && l.listo === null)).toHaveLength(1);
    expect(d.entro + 10 * MINUTO).toBeLessThan(e.ahora);
  });
});
