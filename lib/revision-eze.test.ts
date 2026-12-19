// Lo que vio Ezequiel en la revisión del 14/12 (S10), fijado tal cual lo contó.
import { describe, expect, it } from "vitest";
import { crearPromo } from "./acciones";
import { adelantarDias } from "./pruebas/adelantar";
import { descuentoDeLaCarga } from "./consultas";
import { inicioDelDia, pesos } from "./formato";
import { desglose } from "./negocio";
import { cargar, DATOS, nuevo, recontactado } from "./pruebas/acciones";
import { avisosAbiertos, cuentaDeLaPestana, listaDeSeguimiento, totalDelFormulario } from "./pruebas/eze";
import { pasadosDeRitmo, seguimientoDe } from "./seguimiento";
import type { Estado, LocalId } from "./tipos";

const LOCALES = [1, 2] as const;

describe("Notificaciones «No vuelve»: los días son los de hoy, como en Clientes > Seguimiento", () => {
  it("al avanzar 15 días, cada aviso abierto dice los días de Seguimiento, 15 más que antes", () => {
    const antes = nuevo();
    const despues = adelantarDias(antes, 15);
    let siguenAbiertos = 0;
    for (const local of LOCALES) {
      const previos = new Map(avisosAbiertos(antes, local).map((a) => [a.id, a.dias]));
      const ahora = avisosAbiertos(despues, local);
      for (const a of ahora) {
        expect(a.dias, a.texto).toBe(seguimientoDe(despues, local, a.clienteId)?.dias);
        if (previos.has(a.id)) {
          siguenAbiertos++;
          expect(a.dias, a.texto).toBe((previos.get(a.id) ?? 0) + 15);
        }
      }
    }
    expect(siguenAbiertos).toBeGreaterThan(0);
  });

  it("un «No vuelve» que decía «hace 50 días» no sigue diciendo 50 quince días después", () => {
    const despues = adelantarDias(nuevo(), 15);
    const noVuelve = LOCALES.flatMap((local) => avisosAbiertos(despues, local).filter((a) => a.tipo === "recontactar"));
    expect(noVuelve.length).toBeGreaterThan(0);
    for (const a of noVuelve) expect(a.texto).toMatch(/no vuelve hace \d+ días/);
    // Los mismos avisos, con el reloj otros 15 días más adelante.
    const mas = adelantarDias(despues, 15);
    for (const local of LOCALES) {
      for (const a of avisosAbiertos(mas, local).filter((x) => x.tipo === "recontactar")) {
        expect(a.dias).toBe(seguimientoDe(mas, local, a.clienteId)?.dias);
      }
    }
  });
});

describe("Contador de Seguimiento: la pestaña y la lista dicen lo mismo", () => {
  const momentos: [string, () => Estado][] = [
    ["con la semilla", () => nuevo()],
    ["15 días después", () => adelantarDias(nuevo(), 15)],
    ["30 días después", () => adelantarDias(nuevo(), 30)],
  ];

  it.each(momentos)("%s, en los dos locales", (_, armar) => {
    const e = armar();
    for (const local of LOCALES as readonly LocalId[]) {
      const { titulo, filas } = listaDeSeguimiento(e, local);
      expect(cuentaDeLaPestana(e, local), `Local ${local}`).toBe(filas);
      expect(titulo, `Local ${local}`).toBe(filas);
      expect(filas, `Local ${local}`).toBe(pasadosDeRitmo(e, local).length);
    }
  });

  it("con la semilla la lista no está vacía: la comparación no es de cero contra cero", () => {
    expect(LOCALES.some((local) => listaDeSeguimiento(nuevo(), local).filas > 0)).toBe(true);
  });
});

describe("Promo activa: el formulario dice por qué cambió el total", () => {
  it("cliente con la promo para que vuelva: «menos 15% por promo para que vuelva» y el total cierra", () => {
    const e = recontactado();
    const descuento = descuentoDeLaCarga(e, 2, DATOS.patente, DATOS.telefono);
    expect(descuento).toEqual({ porcentaje: 15, motivo: "promo para que vuelva" });
    const catalogo = e.locales[2].catalogo;
    const d = desglose(catalogo, "tradicional", [], 15);
    expect(totalDelFormulario({ catalogo, servicio: "tradicional", extras: [], descuento })).toBe(
      `${pesos(d.lista)} menos 15% por promo para que vuelva: −${pesos(d.rebaja)} Total ${pesos(d.total)}`,
    );
    // Lo que se promete se cumple: el lavado sale con ese total.
    expect(cargar(e).lavado.importe).toBe(d.total);
  });

  it("antes de elegir el servicio ya avisa el descuento y su motivo", () => {
    const e = recontactado();
    const descuento = descuentoDeLaCarga(e, 2, DATOS.patente, DATOS.telefono);
    expect(totalDelFormulario({ catalogo: e.locales[2].catalogo, servicio: null, extras: [], descuento })).toBe(
      "Tiene 15% de descuento por promo para que vuelva. Se aplica en el total.",
    );
  });

  it("promo del día del local: un cliente nuevo ve «menos 20% por promo del día»", () => {
    const base = nuevo();
    const r = crearPromo(base, 2, { tipo: "unDia", dia: inicioDelDia(base.ahora), descuento: 20 });
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    const descuento = descuentoDeLaCarga(r.estado, 2, "ZZ999ZZ", "3515559999");
    expect(descuento).toEqual({ porcentaje: 20, motivo: "promo del día" });
    const catalogo = r.estado.locales[2].catalogo;
    const d = desglose(catalogo, "tradicional", [], 20);
    expect(d.rebaja).toBeGreaterThan(0);
    expect(totalDelFormulario({ catalogo, servicio: "tradicional", extras: [], descuento })).toBe(
      `${pesos(d.lista)} menos 20% por promo del día: −${pesos(d.rebaja)} Total ${pesos(d.total)}`,
    );
  });

  it("sin promo no aparece ningún «menos»", () => {
    const e = nuevo();
    const descuento = descuentoDeLaCarga(e, 2, "ZZ999ZZ", "3515559999");
    expect(descuento).toBeNull();
    expect(totalDelFormulario({ catalogo: e.locales[2].catalogo, servicio: "tradicional", extras: [], descuento })).not.toContain("menos");
  });
});
