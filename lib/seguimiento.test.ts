import { describe, expect, it } from "vitest";
import { adelantarDias, cargarAuto, cerrarDia, mandarMensajeLibre } from "./acciones";
import { recibirDeCliente, resolverAviso } from "./bot";
import { delLocal } from "./cambios";
import { chatDe } from "./consultas";
import { DIA, MINUTO, inicioDelDia } from "./formato";
import { crearSemilla } from "./semilla";
import {
  aprobarRecordatorio,
  editarSeguimiento,
  escribirle,
  mandarAPerdidos,
  mandarPromoRecontacto,
  paraRecontactar,
  pasadosDeRitmo,
  perdidos,
  resultadoDelMes,
  ritmoDe,
  seguimientoDe,
} from "./seguimiento";
import type { Cliente, Estado, Lavado, LocalId } from "./tipos";

const HOY = Date.UTC(2026, 11, 8);
/** Sin los clientes de ejemplo: cada prueba arma los suyos. Juan va al Local 1. */
function vacio(): Estado {
  const s = crearSemilla(HOY);
  const limpio = (local: LocalId) => ({ ...s.locales[local], avisos: [], chats: {}, contactos: [] });
  return { ...s, clientes: [], lavados: [], locales: { 1: limpio(1), 2: limpio(2) } };
}

/** Un cliente que vino hace `dias` días (uno por visita). */
function conCliente(e: Estado, id: string, dias: number[], cambio: Partial<Cliente> = {}): Estado {
  const cliente: Cliente = {
    id, autos: ["AB123CD"], telefono: "3515550001", nombre: "Juan Pérez", habitual: false,
    sinPromos: false, descuento: null, promoEn: null, nota: null, ...cambio,
  };
  const lavados: Lavado[] = dias.map((d, i) => {
    const entro = inicioDelDia(e.ahora) - d * DIA + 10 * 60 * MINUTO;
    return {
      id: `${id}-${i}`, clienteId: id, patente: cliente.autos[0], local: 1, servicio: "tradicional", extras: [],
      importe: 30000, entro, listo: entro + 60 * MINUTO, cobro: null,
    };
  });
  return { ...e, clientes: [...e.clientes, cliente], lavados: [...e.lavados, ...lavados] };
}

/** Lo de este cliente en el Local 1, donde lava. */
const de = (e: Estado, id: string) => ({
  chat: chatDe(e, 1, id),
  avisos: delLocal(e, 1).avisos.filter((a) => a.clienteId === id),
  abiertos: delLocal(e, 1).avisos.filter((a) => a.clienteId === id && !a.resuelto),
});

describe("cada cliente con su ritmo (S29)", () => {
  it("el ritmo es el promedio de días entre visitas", () => {
    const e = conCliente(vacio(), "juan", [10, 25, 40]);
    expect(ritmoDe(e, 1, "juan")).toBe(15);
  });

  it("con una sola visita, usa el plazo por defecto del dueño", () => {
    const e = conCliente(vacio(), "juan", [10]);
    expect(ritmoDe(e, 1, "juan")).toBe(delLocal(e, 1).seguimiento.diasPrimeraVez);
  });

  it("la etapa depende de su ritmo, no de 30 días para todos", () => {
    const e = vacio();
    const juan = conCliente(e, "juan", [20, 35, 50]);
    const marta = conCliente(e, "marta", [20, 60, 100]);
    expect(seguimientoDe(juan, 1, "juan")?.etapa).toBe("atrasado");
    expect(seguimientoDe(marta, 1, "marta")?.etapa).toBe("alDia");
    expect(seguimientoDe(conCliente(e, "juan", [35, 50, 65]), 1, "juan")?.etapa).toBe("recontactar");
    expect(seguimientoDe(conCliente(e, "juan", [95, 110]), 1, "juan")?.etapa).toBe("perdido");
  });
});

describe("recordatorio suave", () => {
  // Viene cada 15; hace 10 que no viene. Al pasar 15 días, va 25: se pasó de su ritmo.
  const base = () => conCliente(vacio(), "juan", [10, 25, 40]);

  it("al pasarse de su ritmo le llega, sin descuento y con la baja", () => {
    const e = adelantarDias(base(), 15);
    const ultimo = de(e, "juan").chat.at(-1);
    expect(ultimo?.texto).toContain("¡Hola, Juan! Hace 25 días que no pasás por Lavadero. ¿Te reservo un lugar?");
    expect(ultimo?.texto).toContain("respondé BAJA");
    expect(ultimo?.texto).not.toContain("%");
    expect(e.clientes[0].descuento).toBeNull();
    expect(delLocal(e, 1).contactos).toEqual([{ clienteId: "juan", tipo: "recordatorio", hora: e.ahora }]);
    expect(delLocal(e, 2).contactos).toEqual([]);
  });

  it("uno solo por etapa: al volver a adelantar no se repite", () => {
    const uno = adelantarDias(base(), 15);
    const dos = adelantarDias(uno, 3);
    expect(de(dos, "juan").chat.filter((m) => m.texto.includes("no pasás"))).toHaveLength(1);
  });

  it("si el dueño lo aprueba antes, no sale solo: queda en Notificaciones hasta que lo apruebe", () => {
    const r = editarSeguimiento(base(), 1, { ...textos(base()), automatico: false });
    if (!r.ok) throw new Error("no guardó");
    const e = adelantarDias(r.estado, 15);
    expect(de(e, "juan").chat).toHaveLength(0);
    const [aviso] = de(e, "juan").abiertos;
    expect(aviso.tipo).toBe("recordatorio");
    expect(aviso.texto).toBe("Juan (AB123CD) venía cada 15 días y hace 25 que no viene. ¿Le mandás el recordatorio?");
    const aprobado = aprobarRecordatorio(e, 1, aviso.id);
    expect(de(aprobado, "juan").chat.at(-1)?.texto).toContain("Hace 25 días que no pasás");
    expect(de(aprobado, "juan").abiertos).toHaveLength(0);
  });

  it("usa el texto que escribió el dueño", () => {
    const r = editarSeguimiento(base(), 1, { ...textos(base()), textoRecordatorio: "{saludo} ¿Volvés con el {patente}? Van {dias} días." });
    if (!r.ok) throw new Error("no guardó");
    expect(de(adelantarDias(r.estado, 15), "juan").chat.at(-1)?.texto).toContain("¡Hola, Juan! ¿Volvés con el AB123CD? Van 25 días.");
  });
});

describe("sigue sin venir: aviso para recontactar", () => {
  // Cada 15, hace 20 y ya recibió el recordatorio. Al pasar 15 días va 35: más de 15 + 15.
  function recordado() {
    const e = adelantarDias(conCliente(vacio(), "juan", [5, 20, 35]), 15);
    expect(de(e, "juan").chat).toHaveLength(1);
    return adelantarDias(e, 15);
  }

  it("le llega al equipo con lo que hace falta para decidir", () => {
    const [aviso] = de(recordado(), "juan").abiertos;
    expect(aviso.tipo).toBe("recontactar");
    expect(aviso.texto).toBe("Juan (AB123CD) no vuelve hace 35 días, venía cada 15. ¿Lo recontactás?");
  });

  it("al adelantar el reloj, el aviso abierto cuenta los días de hoy, igual que Seguimiento", () => {
    const e = adelantarDias(recordado(), 15);
    const abiertos = de(e, "juan").abiertos;
    expect(abiertos).toHaveLength(1);
    expect(seguimientoDe(e, 1, "juan")?.dias).toBe(50);
    expect(abiertos[0].texto).toBe("Juan (AB123CD) no vuelve hace 50 días, venía cada 15. ¿Lo recontactás?");
  });

  it("«Mandar promo» le manda el descuento, que se cumple, y cierra el aviso", () => {
    const e = recordado();
    const [aviso] = de(e, "juan").abiertos;
    const x = mandarPromoRecontacto(e, 1, aviso.id);
    expect(de(x, "juan").chat.at(-1)?.texto).toContain("Tu próximo lavado tiene 15% de descuento");
    expect(x.clientes[0].descuento).toBe(15);
    expect(delLocal(x, 1).contactos.at(-1)).toMatchObject({ clienteId: "juan", tipo: "recontacto" });
    expect(de(x, "juan").abiertos).toHaveLength(0);
  });

  it("«Escribirle» abre su conversación y cuenta como recontactado", () => {
    const e = recordado();
    const [aviso] = de(e, "juan").abiertos;
    const x = escribirle(e, 1, aviso.id);
    expect(delLocal(x, 1).clienteActivo).toBe("juan");
    expect(delLocal(x, 1).contactos.at(-1)).toMatchObject({ clienteId: "juan", tipo: "recontacto" });
    expect(de(x, "juan").abiertos).toHaveLength(0);
  });

  it("«Ya vino / descartar» no lo vuelve a avisar hasta su próxima visita", () => {
    const e = recordado();
    const [aviso] = de(e, "juan").abiertos;
    const x = adelantarDias(resolverAviso(e, 1, aviso.id), 15);
    expect(de(x, "juan").avisos.filter((a) => a.tipo === "recontactar")).toHaveLength(1);
  });

  it("la cuenta para el dueño: «Hoy hay 1 cliente para recontactar», también a las 21", () => {
    const e = recordado();
    expect(paraRecontactar(e, 1)).toBe(1);
    expect(paraRecontactar(e, 2)).toBe(0);
    expect(cerrarDia(e).chatDueno.at(-1)?.texto).toContain("Hoy hay 1 cliente para recontactar.");
  });
});

describe("la cuenta de la pestaña Seguimiento", () => {
  it.each([1, 2] as const)("cuenta los que se pasaron de su ritmo en el Local %i, sin los perdidos, que van en otra lista", (local) => {
    const e = crearSemilla(HOY);
    const etapas = pasadosDeRitmo(e, local).map((s) => s.etapa);
    expect(etapas.every((x) => x === "atrasado" || x === "recontactar")).toBe(true);
    expect(pasadosDeRitmo(e, local).length + perdidos(e, local).length).toBe(
      e.clientes.filter((c) => {
        const s = seguimientoDe(e, local, c.id);
        return s && s.etapa !== "alDia";
      }).length,
    );
    expect(perdidos(e, local).length).toBeGreaterThan(0);
  });
});

describe("perdido", () => {
  it("pasados los 90 días sale de los avisos y queda en la lista aparte", () => {
    const e = adelantarDias(adelantarDias(conCliente(vacio(), "juan", [70, 85]), 15), 10);
    expect(de(e, "juan").abiertos).toHaveLength(0);
    expect(perdidos(e, 1).map((s) => s.cliente.id)).toEqual(["juan"]);
  });

  it("la campaña a los perdidos les manda la promo con descuento", () => {
    const e = mandarAPerdidos(conCliente(vacio(), "juan", [95]), 1);
    expect(de(e, "juan").chat.at(-1)?.texto).toContain("15% de descuento");
    expect(e.clientes[0].descuento).toBe(15);
  });
});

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

  it("si reservó por WhatsApp, también", () => {
    const e = recibirDeCliente(conAviso(), 1, "juan", "Sábado a la mañana");
    expect(de(e, "juan").abiertos.map((a) => a.tipo)).toEqual(["reserva"]);
    expect(seguimientoDe(e, 1, "juan")).toBeNull();
  });
});

describe("al mes: si sirve", () => {
  it("de los recontactados, cuántos volvieron y cuánto facturaron", () => {
    let e = conCliente(vacio(), "juan", [10, 25, 40]);
    e = conCliente(e, "marta", [10, 25, 40], { autos: ["AC456EF"], telefono: "3515550002" });
    e = adelantarDias(e, 15);
    const r = cargarAuto(e, { patente: "AB123CD", telefono: "3515550001", servicio: "premium", local: 1 });
    if (!r.ok) throw new Error("no cargó");
    const listo = cerrarDia(r.estado);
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

/** Los ajustes de ahora, como los escribe el dueño. */
function textos(e: Estado) {
  const s = delLocal(e, 1).seguimiento;
  return {
    diasPrimeraVez: String(s.diasPrimeraVez),
    diasRecontactar: String(s.diasRecontactar),
    diasPerdido: String(s.diasPerdido),
    diasEntreMensajes: String(s.diasEntreMensajes),
    automatico: s.automatico,
    textoRecordatorio: s.textoRecordatorio,
    textoPromo: s.textoPromo,
  };
}

describe("los datos de ejemplo cuentan la historia", () => {
  it("arrancan con 4 para recontactar (2 por local), 2 perdidos y el resultado del mes", () => {
    const e = crearSemilla(HOY);
    expect([paraRecontactar(e, 1), paraRecontactar(e, 2)]).toEqual([2, 2]);
    expect(delLocal(e, 1).avisos.find((a) => a.clienteId === "c0")?.texto).toBe("Marta (" + e.clientes[0].autos[0] + ") no vuelve hace 35 días, venía cada 15. ¿Lo recontactás?");
    expect(perdidos(e, 1).map((s) => s.cliente.id)).toEqual(["c10"]);
    expect(perdidos(e, 2).map((s) => s.cliente.id)).toEqual(["c11"]);
    const [uno, dos] = [resultadoDelMes(e, 1), resultadoDelMes(e, 2)];
    expect(uno).toMatchObject({ recontactados: 5, volvieron: 2 });
    expect(dos).toMatchObject({ recontactados: 4, volvieron: 1 });
    expect(uno.facturado).toBeGreaterThan(0);
    expect(dos.facturado).toBeGreaterThan(0);
  });

  it("al pasar 15 días: premium antes que recordatorio, recordatorios a los que se atrasan y avisos a los recordados", () => {
    const e = adelantarDias(crearSemilla(HOY), 15);
    // Cada no habitual va a un solo local: se mira en los dos.
    const abiertos = (id: string) =>
      [1, 2].flatMap((l) => delLocal(e, l as LocalId).avisos).filter((a) => a.clienteId === id && !a.resuelto).map((a) => a.tipo);
    // Solo los de este salto: los de ejemplo ya traían uno del ciclo anterior.
    const recordados = (id: string) =>
      [1, 2].flatMap((l) => delLocal(e, l as LocalId).contactos).filter((c) => c.clienteId === id && c.tipo === "recordatorio" && c.hora > HOY).length;
    for (const id of ["c4", "c5", "c6"]) {
      expect(abiertos(id)).toEqual(["premium"]);
      expect(recordados(id)).toBe(0);
    }
    for (const id of ["c9", "c12", "c13", "c14"]) expect(recordados(id)).toBe(1);
    for (const id of ["c7", "c8"]) expect(abiertos(id)).toEqual(["recontactar"]);
  });
});
