import { describe, expect, it } from "vitest";
import { cargarAuto, cerrarDia, mandarMensajeLibre } from "./acciones";
import { adelantarDias } from "./pruebas/adelantar";
import { recibirDeCliente } from "./bot";
import { DIA, MINUTO } from "./formato";
import { editarSeguimiento, resultadoDelMes, seguimientoDe } from "./seguimiento";
import { HOY, vacio, conCliente, de, textos } from "./pruebas/seguimiento";

describe("que no reciba de todo", () => {
  const base = () => conCliente(vacio(), "juan", [10, 25, 40]);

  it("si le llegó otro mensaje de venta en la última semana, el recordatorio espera", () => {
    const r = mandarMensajeLibre({ ...base(), ahora: base().ahora + 12 * DIA }, 1, "{saludo} Abrimos el domingo.");
    if (!r.ok) throw new Error("no mandó");
    const e = adelantarDias(r.estado, 3);
    expect(de(e, "juan").chat.filter((m) => m.texto.includes("no pasás"))).toHaveLength(0);
    const despues = adelantarDias(e, 5);
    expect(de(despues, "juan").chat.filter((m) => m.texto.includes("no pasás"))).toHaveLength(1);
  });

  it("si tiene el premium para ofrecer, no le llega también el recordatorio", () => {
    const b = base();
    const premium = { id: "p", clienteId: "juan", tipo: "premium" as const, texto: "", hora: HOY, resuelto: false };
    const e = { ...b, locales: { ...b.locales, 1: { ...b.locales[1], avisos: [premium] } } };
    expect(de(adelantarDias(e, 15), "juan").chat).toHaveLength(0);
  });

  it("el que pidió la baja no recibe nada del seguimiento", () => {
    const e = adelantarDias(adelantarDias(conCliente(vacio(), "juan", [10, 25, 40], { sinPromos: true }), 15), 15);
    expect(de(e, "juan").chat).toHaveLength(0);
    expect(de(e, "juan").avisos).toHaveLength(0);
  });
});

describe("se corta solo", () => {
  function conAviso() {
    const e = adelantarDias(adelantarDias(conCliente(vacio(), "juan", [5, 20, 35]), 15), 15);
    expect(de(e, "juan").abiertos).toHaveLength(1);
    return e;
  }

  it("si vuelve, el aviso desaparece y la etapa se resetea", () => {
    const r = cargarAuto(conAviso(), { patente: "AB123CD", telefono: "3515550001", servicio: "tradicional", local: 1 });
    if (!r.ok) throw new Error("no cargó");
    expect(de(r.estado, "juan").abiertos).toHaveLength(0);
    expect(seguimientoDe(r.estado, 1, "juan")).toBeNull();
  });

  it("preguntar si puede ir no lo corta: no hay reservas, se corta cuando vuelve (S13)", () => {
    const e = recibirDeCliente(conAviso(), 1, "juan", "Sábado a la mañana");
    expect(de(e, "juan").abiertos.map((a) => a.tipo)).toEqual(de(conAviso(), "juan").abiertos.map((a) => a.tipo));
    expect(seguimientoDe(e, 1, "juan")).not.toBeNull();
  });
});

describe("al mes: si sirve", () => {
  it("de los recontactados, cuántos volvieron y cuánto facturaron", () => {
    let e = conCliente(vacio(), "juan", [10, 25, 40]);
    e = conCliente(e, "marta", [10, 25, 40], { autos: ["AC456EF"], telefono: "3515550002" });
    e = adelantarDias(e, 15);
    // Vuelve un rato después del recontacto.
    const r = cargarAuto({ ...e, ahora: e.ahora + MINUTO }, { patente: "AB123CD", telefono: "3515550001", servicio: "premium", local: 1 });
    if (!r.ok) throw new Error("no cargó");
    const listo = cerrarDia(r.estado, true);
    const importe = listo.lavados.at(-1)?.importe ?? 0;
    expect(resultadoDelMes(listo, 1)).toEqual({ recontactados: 2, volvieron: 1, facturado: importe });
    expect(resultadoDelMes(listo, 2)).toEqual({ recontactados: 0, volvieron: 0, facturado: 0 });
  });
});

describe("ajustes del seguimiento", () => {
  it("rechaza días fuera de rango y textos vacíos", () => {
    const e = vacio();
    const r = editarSeguimiento(e, 1, { ...textos(e), diasPrimeraVez: "0", diasPerdido: "10", textoPromo: "  " });
    expect(r).toEqual({
      ok: false,
      errores: {
        diasPrimeraVez: "Días enteros, de 1 a 365.",
        diasPerdido: "Días enteros, de 30 a 730.",
        textoPromo: "Escribí el mensaje.",
      },
    });
  });
});
