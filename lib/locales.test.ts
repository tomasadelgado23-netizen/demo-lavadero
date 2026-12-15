import { describe, expect, it } from "vitest";
import { adelantarDias, avisarPromo, cargarAuto, cerrarDia, crearPromo, editarServicio, mandarMensajeLibre, marcarListo } from "./acciones";
import { recibirDeCliente } from "./bot";
import { avisosAbiertos, buscarClientes, chatDe, clientesDe, conversaciones, descuentoPara, historial } from "./consultas";
import { DIA, MINUTO, inicioDelDia } from "./formato";
import { interpretarCliente } from "./interprete";
import { TELEFONOS_LOCAL } from "./negocio";
import { crearSemilla } from "./semilla";
import { paraRecontactar, pasadosDeRitmo, perdidos, puedeContactar, resultadoDelMes, ritmoDe, seguimientoDe } from "./seguimiento";
import type { Cliente, Estado, Lavado, LocalId } from "./tipos";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);

/** Sin clientes ni actividad: cada prueba arma los suyos. */
function vacio(): Estado {
  const s = nuevo();
  const limpio = (local: LocalId) => ({ ...s.locales[local], avisos: [], chats: {}, contactos: [], pendientes: {} });
  return { ...s, clientes: [], lavados: [], locales: { 1: limpio(1), 2: limpio(2) } };
}

/** Un cliente con visitas terminadas hace `dias` días en cada local. */
function conCliente(e: Estado, id: string, visitas: Partial<Record<LocalId, number[]>>, cambio: Partial<Cliente> = {}): Estado {
  const cliente: Cliente = {
    id, autos: ["AB123CD"], telefono: "3515550001", nombre: "Juan Pérez", habitual: false,
    sinPromos: false, descuento: null, promoEn: null, nota: null, ...cambio,
  };
  const lavados: Lavado[] = ([1, 2] as const).flatMap((local) =>
    (visitas[local] ?? []).map((d, i) => {
      const entro = inicioDelDia(e.ahora) - d * DIA + 10 * 60 * MINUTO;
      return {
        id: `${id}-${local}-${i}`, clienteId: id, patente: cliente.autos[0], local, servicio: "tradicional" as const,
        extras: [], importe: 30000, entro, listo: entro + 60 * MINUTO, cobro: null,
      };
    }),
  );
  return { ...e, clientes: [...e.clientes, cliente], lavados: [...e.lavados, ...lavados] };
}

function cargarYTerminar(e: Estado, local: LocalId, datos: { patente: string; telefono: string }) {
  const r = cargarAuto(e, { ...datos, servicio: "tradicional", local });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  const lavado = r.estado.lavados.at(-1) as Lavado;
  return { e: marcarListo(r.estado, lavado.id), lavado };
}

describe("cada local con su WhatsApp (S32)", () => {
  it("cada local tiene su número", () => {
    expect(TELEFONOS_LOCAL).toEqual({ 1: "351 555-0101", 2: "351 555-0202" });
  });

  it("un mensaje al número del Local 2 reserva en el Local 2 sin preguntar el local", () => {
    const e = conCliente(vacio(), "juan", { 2: [10] });
    const r = recibirDeCliente(e, 2, "juan", "el sábado a la mañana");
    const chat = chatDe(r, 2, "juan");
    expect(chat.at(-1)?.texto).toMatch(/sábado 12\/12 a las 10:00 en Local 2/);
    expect(chat.map((m) => m.texto).join("\n")).not.toMatch(/qué local|Local 1 o/i);
    expect(avisosAbiertos(r, 2).filter((a) => a.clienteId === "juan").map((a) => a.tipo)).toEqual(["reserva"]);
    expect(avisosAbiertos(r, 1)).toEqual([]);
  });

  it("la conversación aparece solo en las conversaciones del local que recibió el mensaje", () => {
    const e = conCliente(vacio(), "juan", { 1: [20], 2: [10] });
    const r = recibirDeCliente(e, 2, "juan", "gracias");
    expect(conversaciones(r, 2).map((c) => c.cliente.id)).toEqual(["juan"]);
    expect(conversaciones(r, 1)).toEqual([]);
    expect(chatDe(r, 1, "juan")).toEqual([]);
  });

  it("junta los datos de a uno y, con el día, confirma en el local del número", () => {
    const e = conCliente(vacio(), "juan", { 1: [10] });
    let r = recibirDeCliente(e, 1, "juan", "dale");
    expect(chatDe(r, 1, "juan").at(-1)?.texto).toBe("¡Buenísimo! ¿Qué día te queda bien?");
    r = recibirDeCliente(r, 1, "juan", "el sábado a la tarde");
    expect(chatDe(r, 1, "juan").at(-1)?.texto).toMatch(/sábado 12\/12 a las 16:00 en Local 1/);
  });

  it("nombrar un local no es una duda: se ignora", () => {
    const ahora = Date.UTC(2026, 11, 8, 17, 30);
    expect(interpretarCliente("Sábado a la mañana en el local 2", ahora)).toEqual({ tipo: "reserva", dia: Date.UTC(2026, 11, 12), minutos: 600 });
    expect(interpretarCliente("en el local 1", ahora)).toEqual({ tipo: "reserva", dia: null, minutos: null });
  });
});

describe("clientes de cada local (S32)", () => {
  it("el que fue a los dos aparece en los dos, con el historial de cada uno", () => {
    const uno = cargarYTerminar(nuevo(), 1, { patente: "AB123CD", telefono: "3515551234" });
    const dos = cargarYTerminar(uno.e, 2, { patente: "AB123CD", telefono: "3515551234" });
    const id = uno.lavado.clienteId;
    expect(dos.lavado.clienteId).toBe(id);
    expect(clientesDe(dos.e, 1).map((c) => c.id)).toContain(id);
    expect(clientesDe(dos.e, 2).map((c) => c.id)).toContain(id);
    expect(historial(dos.e, 1, id).map((l) => l.id)).toEqual([uno.lavado.id]);
    expect(historial(dos.e, 2, id).map((l) => l.id)).toEqual([dos.lavado.id]);
    expect(buscarClientes(dos.e, 2, "AB123").map((c) => c.id)).toEqual([id]);
  });

  it("el que vino solo a un local no aparece en el otro", () => {
    const { e, lavado } = cargarYTerminar(nuevo(), 1, { patente: "AB123CD", telefono: "3515551234" });
    expect(clientesDe(e, 2).map((c) => c.id)).not.toContain(lavado.clienteId);
    expect(buscarClientes(e, 2, "AB123CD")).toEqual([]);
  });

  it("cada aviso de listo va al chat del local donde se lavó", () => {
    const { e, lavado } = cargarYTerminar(nuevo(), 2, { patente: "AB123CD", telefono: "3515551234" });
    expect(chatDe(e, 2, lavado.clienteId).at(-1)?.texto).toContain("Local 2");
    expect(chatDe(e, 1, lavado.clienteId)).toEqual([]);
  });
});

describe("precios de cada local (S32)", () => {
  it("cambiar un precio en el Local 2 no cambia lo que cobra el Local 1", () => {
    const r = editarServicio(nuevo(), 2, "tradicional", { nombre: "Tradicional", descripcion: "Carrocería e interior.", precio: "$ 41.000" });
    if (!r.ok) throw new Error("no guardó");
    const en1 = cargarAuto(r.estado, { patente: "AB123CD", telefono: "3515551234", servicio: "tradicional", local: 1 });
    const en2 = cargarAuto(r.estado, { patente: "AC456EF", telefono: "3515552222", servicio: "tradicional", local: 2 });
    if (!en1.ok || !en2.ok) throw new Error("no cargó");
    expect(en1.estado.lavados.at(-1)?.importe).toBe(30000);
    expect(en2.estado.lavados.at(-1)?.importe).toBe(41000);
  });
});

describe("promos de cada local (S32)", () => {
  function conPromoEn1(e: Estado) {
    const r = crearPromo(e, 1, { tipo: "segundoAuto", descuento: 30 });
    if (!r.ok) throw new Error("no creó");
    return r.estado;
  }

  it("la promo del Local 1 les llega solo a sus clientes sin baja, por el chat del Local 1", () => {
    let e = conCliente(vacio(), "ana", { 1: [5] }, { autos: ["AA111AA"], telefono: "3515550011" });
    e = conCliente(e, "beto", { 2: [5] }, { autos: ["BB222BB"], telefono: "3515550022" });
    e = conCliente(e, "caro", { 1: [5], 2: [9] }, { autos: ["CC333CC"], telefono: "3515550033" });
    e = conCliente(e, "dani", { 1: [5] }, { autos: ["DD444DD"], telefono: "3515550044", sinPromos: true });
    e = conPromoEn1(e);
    const avisado = avisarPromo(e, 1, e.locales[1].promos[0].id);
    const recibieron = (local: LocalId) => clientesDe(avisado, local).filter((c) => chatDe(avisado, local, c.id).some((m) => m.texto.includes("segundo auto"))).map((c) => c.id);
    expect(recibieron(1)).toEqual(["ana", "caro"]);
    expect(recibieron(2)).toEqual([]);
    expect(chatDe(avisado, 1, "beto")).toEqual([]);
    // La promo es del Local 1: en el Local 2 no descuenta.
    expect(descuentoPara(avisado, 1, "ana", "ZZ999ZZ")).toBeNull();
  });

  it("la baja pedida en el chat del Local 2 frena las promos del Local 1", () => {
    const e = conPromoEn1(conCliente(vacio(), "caro", { 1: [5], 2: [9] }));
    const baja = recibirDeCliente(e, 2, "caro", "BAJA");
    const avisado = avisarPromo(baja, 1, baja.locales[1].promos[0].id);
    expect(chatDe(avisado, 1, "caro")).toEqual([]);
    const libre = mandarMensajeLibre(baja, 1, "{saludo} Abrimos el domingo.");
    expect(libre.ok && chatDe(libre.estado, 1, "caro")).toEqual([]);
  });

  it("el mensaje libre va solo a los clientes del local", () => {
    let e = conCliente(vacio(), "ana", { 1: [5] }, { autos: ["AA111AA"], telefono: "3515550011" });
    e = conCliente(e, "beto", { 2: [5] }, { autos: ["BB222BB"], telefono: "3515550022" });
    const r = mandarMensajeLibre(e, 2, "{saludo} Abrimos el domingo.");
    if (!r.ok) throw new Error("no mandó");
    expect(chatDe(r.estado, 2, "beto").at(-1)?.texto).toContain("Abrimos el domingo.");
    expect(chatDe(r.estado, 1, "ana")).toEqual([]);
    expect(chatDe(r.estado, 2, "ana")).toEqual([]);
  });
});

describe("seguimiento de cada local (S32)", () => {
  it("el ritmo sale de los lavados de ese local", () => {
    const e = conCliente(vacio(), "juan", { 1: [10, 25, 40], 2: [5, 45] });
    expect(ritmoDe(e, 1, "juan")).toBe(15);
    expect(ritmoDe(e, 2, "juan")).toBe(40);
    // Los días, desde la última visita a cualquiera de los dos (S36).
    expect(seguimientoDe(e, 1, "juan")?.dias).toBe(5);
    expect(seguimientoDe(e, 2, "juan")?.dias).toBe(5);
    expect(seguimientoDe(e, 2, "nadie")).toBeNull();
  });

  it("si el Local 1 le mandó algo de venta hace 3 días, el recordatorio del Local 2 espera: la persona es una", () => {
    const base = conCliente(vacio(), "juan", { 1: [60], 2: [10, 25, 40] });
    const r = mandarMensajeLibre({ ...base, ahora: base.ahora + 12 * DIA }, 1, "{saludo} Abrimos el domingo.");
    if (!r.ok) throw new Error("no mandó");
    const e = adelantarDias(r.estado, 3);
    expect(puedeContactar(e, 2, "juan")).toBe(false);
    const recordatorios = (x: Estado) => chatDe(x, 2, "juan").filter((m) => m.texto.includes("no pasás"));
    expect(recordatorios(e)).toHaveLength(0);
    const despues = adelantarDias(e, 5);
    expect(recordatorios(despues)).toHaveLength(1);
    // El resultado del mes es de cada local.
    expect(resultadoDelMes(despues, 2).recontactados).toBe(1);
    expect(resultadoDelMes(despues, 1).recontactados).toBe(0);
  });
});

describe("si lavó en cualquier local, está al día (S36)", () => {
  const recordatorios = (x: Estado, local: LocalId) => chatDe(x, local, "juan").filter((m) => m.texto.includes("no pasás"));

  it("viene cada 15 al Local 2 y lavó ayer en el Local 1: el Local 2 no le manda el recordatorio ni lo lista", () => {
    // Al pasar 10 días: 20 desde el Local 2 (pasado de su ritmo de 15), pero 11 desde que lavó en el Local 1.
    const e = adelantarDias(conCliente(vacio(), "juan", { 1: [1], 2: [10, 25, 40] }), 10);
    expect(ritmoDe(e, 2, "juan")).toBe(15);
    expect(seguimientoDe(e, 2, "juan")).toMatchObject({ etapa: "alDia", dias: 11, ritmo: 15 });
    expect(recordatorios(e, 2)).toHaveLength(0);
    expect(recordatorios(e, 1)).toHaveLength(0);
    expect(pasadosDeRitmo(e, 2).map((s) => s.cliente.id)).not.toContain("juan");
    expect(e.locales[2].avisos.filter((a) => a.clienteId === "juan")).toEqual([]);
  });

  it("ni recontacto ni perdido en un local si vino hace poco al otro", () => {
    const recontactar = adelantarDias(conCliente(vacio(), "juan", { 1: [2], 2: [35, 50, 65] }), 1);
    expect(seguimientoDe(recontactar, 2, "juan")?.etapa).toBe("alDia");
    expect(paraRecontactar(recontactar, 2)).toBe(0);
    expect(pasadosDeRitmo(recontactar, 2)).toEqual([]);
    const perdido = conCliente(vacio(), "juan", { 1: [3], 2: [100] });
    expect(perdidos(perdido, 2)).toEqual([]);
  });

  it("sin una visita reciente en ningún local, el recordatorio sale igual", () => {
    // En el Local 1 viene cada 60: a los 20 días está al día ahí; en el Local 2 se pasó de su ritmo de 15.
    const e = adelantarDias(conCliente(vacio(), "juan", { 1: [60, 120], 2: [10, 25, 40] }), 10);
    expect(seguimientoDe(e, 2, "juan")).toMatchObject({ etapa: "atrasado", dias: 20 });
    expect(recordatorios(e, 2)).toHaveLength(1);
    expect(recordatorios(e, 1)).toHaveLength(0);
    expect(pasadosDeRitmo(e, 2).map((s) => s.cliente.id)).toEqual(["juan"]);
  });

  it("el aviso para recontactar del Local 2 desaparece si vuelve a lavar en el Local 1", () => {
    const e = adelantarDias(conCliente(vacio(), "juan", { 2: [35, 50, 65] }), 1);
    expect(paraRecontactar(e, 2)).toBe(1);
    const { e: volvio } = cargarYTerminar(e, 1, { patente: "AB123CD", telefono: "3515550001" });
    expect(paraRecontactar(volvio, 2)).toBe(0);
    expect(paraRecontactar(adelantarDias(volvio, 1), 2)).toBe(0);
  });
});

describe("el reporte de las 21 (S32)", () => {
  it("sigue siendo un solo mensaje al dueño con los dos locales y el total", () => {
    const e = cerrarDia(nuevo());
    expect(e.chatDueno).toHaveLength(1);
    const texto = e.chatDueno[0].texto;
    expect(texto).toContain("*Local 1*");
    expect(texto).toContain("*Local 2*");
    expect(texto).toContain("*Los dos juntos*");
    expect(texto).toContain("Hoy hay 4 clientes para recontactar.");
  });
});
