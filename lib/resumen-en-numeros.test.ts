import { describe, expect, it } from "vitest";
import { cerrarDia } from "./acciones";
import { pesos } from "./formato";
import { nombreLocal } from "./negocio";
import { resumenDeAhora } from "./pruebas/caja";
import { a, diaArmado, diaSinContar } from "./pruebas/dia-armado";
import { nuevo, vacio } from "./pruebas/locales";
import { resumenEnNumeros, type ResumenEnNumeros } from "./resumen-21";
import type { Estado } from "./tipos";

const autos = (n: number) => (n === 1 ? "1 auto" : `${n} autos`);

/** El mensaje, armado solo con las cifras de la tarjeta: si da distinto, las dos vistas no dicen lo mismo. */
function mensajeDesde(n: ResumenEnNumeros, dia: string): string[] {
  const hayRaro = n.locales.some((l) => l.detalle !== null);
  return [
    `${n.salio ? "Así cerró" : "Así va"} el ${dia}: *${pesos(n.total)} · ${autos(n.autos)}* (${n.comparacion})`,
    ...(n.porCobrar > 0 ? [`Cobrado ${pesos(n.cobrado)} · falta cobrar ${pesos(n.porCobrar)}`] : []),
    ...n.locales.map((l) => `${nombreLocal(l.local)}: ${pesos(l.total)} · ${autos(l.autos)}${l.variacion ? ` (${l.variacion})` : ""}`),
    "",
    "*Caja*, efectivo sin el fondo:",
    ...n.locales.flatMap((l) => [
      [`${nombreLocal(l.local)}: ${pesos(l.enCaja)} en caja`, ...l.caja].join(" · "),
      ...(l.detalle ? [`↳ ${l.detalle}`] : []),
    ]),
    ...(n.conjuntos > 0 ? [`Gastos conjuntos: ${pesos(n.conjuntos)} (no salen de ninguna caja)`] : []),
    ...(n.recontactar === 1 ? ["Hoy hay 1 cliente para recontactar."] : n.recontactar > 1 ? [`Hoy hay ${n.recontactar} clientes para recontactar.`] : []),
    ...(hayRaro ? [] : ["Detalle en Finanzas."]),
  ];
}

const diaDe = (texto: string) => texto.slice(texto.indexOf(" el ") + " el ".length, texto.indexOf(":"));

describe("el resumen de las 21 en números (S21): las mismas cifras que el mensaje", () => {
  it("el día armado a las 21: total, cobrado, cada local con su caja, el detalle del que falta y los conjuntos", () => {
    const e = cerrarDia(diaArmado(), true);
    const n = resumenEnNumeros(e);
    expect(n).toMatchObject({
      salio: true, sale: a(21),
      total: 370000, autos: 9, comparacion: "+16% vs el martes pasado", contra: "el martes pasado",
      cobrado: 290000, porCobrar: 80000, conjuntos: 80000,
      locales: [
        {
          local: 1, total: 200000, autos: 5, variacion: "+67%", enCaja: 52000, caja: ["faltan $2.000 (faltó cambio)"],
          detalle: "Efectivo $60.000, Transferencia $50.000, Débito $40.000. Gastos $28.000, $8.000 en efectivo",
        },
        { local: 2, total: 170000, autos: 4, variacion: "-15%", enCaja: 101000, caja: ["sobran $500 (vuelto de más)"], detalle: null },
      ],
    });
    // El texto de la vista «Mensaje» es el que le llegó al dueño.
    expect(n.texto).toBe(e.chatDueno.at(-1)?.texto);
  });

  it("antes de las 21 todavía no salió: los números de ahora, sin alertas de caja", () => {
    const e = diaSinContar();
    const n = resumenEnNumeros(e);
    expect(n).toMatchObject({ salio: false, sale: a(21), total: 340000, autos: 8, porCobrar: 50000 });
    expect(n.locales.map((l) => [l.total, l.autos, l.caja, l.detalle])).toEqual([
      [200000, 5, [], null],
      [140000, 3, [], null],
    ]);
    expect(n.texto).toBe(resumenDeAhora(e));
  });

  it("a las 21 sin contar: «todavía no contó la caja» y el detalle en los dos locales", () => {
    const n = resumenEnNumeros(cerrarDia(diaSinContar(), true));
    expect(n.locales.map((l) => l.caja)).toEqual([["todavía no contó la caja"], ["todavía no contó la caja"]]);
    expect(n.locales.every((l) => l.detalle !== null)).toBe(true);
  });

  it("sin la semana pasada: «sin datos» en el total y sin variación por local", () => {
    const n = resumenEnNumeros(vacio());
    expect(n.comparacion).toBe("sin datos del martes pasado");
    expect(n.locales.map((l) => l.variacion)).toEqual([null, null]);
  });

  const dias: [string, () => Estado][] = [
    ["el día armado, contado", () => cerrarDia(diaArmado(), true)],
    ["el día armado, antes de las 21", diaSinContar],
    ["el día armado, sin contar a las 21", () => cerrarDia(diaSinContar(), true)],
    ["la semilla, ahora", nuevo],
    ["la semilla, a las 21", () => cerrarDia(nuevo(), true)],
    ["un día sin nada", vacio],
  ];
  it.each(dias)("%s: el mensaje se arma línea por línea con las cifras de la tarjeta", (_, dia) => {
    const e = dia();
    const n = resumenEnNumeros(e);
    expect(n.texto).toBe(resumenDeAhora(e));
    expect(n.texto.split("\n")).toEqual(mensajeDesde(n, diaDe(n.texto)));
  });
});
