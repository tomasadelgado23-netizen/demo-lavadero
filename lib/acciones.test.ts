import { describe, expect, it } from "vitest";
import { adelantarDias, cargarAuto, cerrarDia, marcarListo } from "./acciones";
import { mandarPromoRecontacto } from "./seguimiento";
import { delLocal } from "./cambios";
import { chatDe, clientesConTelefono, clientesDormidos, resumenDelDia, ultimoLavado } from "./consultas";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado } from "./tipos";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);
const DATOS = { patente: "ab 123 cd", telefono: "0351 15 555 1234", servicio: "tradicional", local: 2 } as const;

function cargar(e: Estado, datos: Parameters<typeof cargarAuto>[1] = DATOS) {
  const r = cargarAuto(e, datos);
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  const lavado = r.estado.lavados.at(-1) as Lavado;
  return { e: r.estado, lavado };
}

describe("semilla (spec §3)", () => {
  it("tiene 40 clientes, 9 que no vienen hace más de 30 días y 25 autos hoy entre los dos locales", () => {
    const e = nuevo();
    expect(e.clientes).toHaveLength(40);
    expect(e.clientes.map((c) => c.autos[0])).toHaveLength(40);
    expect(clientesDormidos(e)).toHaveLength(9);
    const hoy = e.lavados.filter((l) => l.entro >= HOY);
    expect(hoy).toHaveLength(25);
    expect(new Set(hoy.map((l) => l.local))).toEqual(new Set([1, 2]));
    expect(hoy.some((l) => l.listo === null)).toBe(true);
    expect(e.lavados.every((l) => l.entro <= e.ahora && (l.listo ?? 0) <= e.ahora)).toBe(true);
  });

  it("es siempre la misma para la misma fecha", () => {
    expect(nuevo()).toEqual(nuevo());
  });
});

describe("cargarAuto", () => {
  it("crea al cliente con la patente y el teléfono normalizados", () => {
    const { e, lavado } = cargar(nuevo());
    const cliente = e.clientes.find((c) => c.id === lavado.clienteId);
    expect(cliente).toMatchObject({ autos: ["AB123CD"], telefono: "3515551234" });
    expect(lavado).toMatchObject({ local: 2, servicio: "tradicional", importe: 30000, listo: null });
    expect(e.clientes).toHaveLength(41);
    expect(delLocal(e, 2).clienteActivo).toBe(lavado.clienteId);
    expect(delLocal(e, 1).clienteActivo).toBeNull();
  });

  it("no duplica a un cliente que vuelve y actualiza su teléfono", () => {
    const base = nuevo();
    const dormido = clientesDormidos(base)[0].cliente;
    const { e } = cargar(base, { ...DATOS, patente: dormido.autos[0] });
    expect(e.clientes).toHaveLength(40);
    expect(e.clientes.find((c) => c.id === dormido.id)?.telefono).toBe("3515551234");
  });

  it("dice qué falta en cada campo y no carga nada", () => {
    const r = cargarAuto(nuevo(), { patente: " ", telefono: "123", servicio: null, local: 1 });
    expect(r).toMatchObject({ ok: false });
    if (!r.ok) expect(Object.keys(r.errores).sort()).toEqual(["patente", "servicio", "telefono"]);
  });

  it.each([
    ["QA-004!!", /solo letras y números/i],
    ["ABCDEFGHIJKLMNO", /hasta 8/i],
    ["Q 7", /al menos 5/i],
    ["AB 1", /al menos 5/i],
    ["1234567", /letras y números/i],
    ["ABCDEFG", /letras y números/i],
  ])("con la patente %j no carga y dice por qué (bug QA 3)", (patente, error) => {
    const r = cargarAuto(nuevo(), { ...DATOS, patente });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores.patente).toMatch(error);
  });

  it("una patente con formato raro pero posible se carga igual: se advierte, no se bloquea", () => {
    expect(cargarAuto(nuevo(), { ...DATOS, patente: "QA 004 A" }).ok).toBe(true);
  });

  it("el nombre es opcional: si viene, queda en la ficha; vacío, no borra el que tenía", () => {
    const r = cargarAuto(nuevo(), { ...DATOS, nombre: "  Jorge Paz " });
    if (!r.ok) throw new Error("no cargó");
    const cliente = r.estado.clientes.find((c) => c.telefono === "3515551234");
    expect(cliente?.nombre).toBe("Jorge Paz");
    const otra = cargarAuto(nuevo(), DATOS);
    if (!otra.ok) throw new Error("no cargó");
    expect(otra.estado.clientes.find((c) => c.telefono === "3515551234")?.nombre).toBeNull();
    const conNombre = { ...r.estado, lavados: r.estado.lavados.map((l) => ({ ...l, listo: l.listo ?? r.estado.ahora })) };
    const vuelve = cargarAuto(conNombre, { ...DATOS, nombre: "" });
    if (!vuelve.ok) throw new Error("no cargó");
    expect(vuelve.estado.clientes.find((c) => c.id === cliente?.id)?.nombre).toBe("Jorge Paz");
  });

  it("no deja cargar dos veces un auto que está adentro", () => {
    const { e } = cargar(nuevo());
    const r = cargarAuto(e, DATOS);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores.patente).toContain("Local 2");
  });
});

describe("marcarListo", () => {
  it("manda el WhatsApp con local e importe, sin foto, y actualiza el último lavado", () => {
    const { e, lavado } = cargar(nuevo());
    const listo = marcarListo(e, lavado.id);
    const mensaje = chatDe(listo, 2, lavado.clienteId).at(-1);
    expect(mensaje).not.toHaveProperty("foto");
    expect(mensaje?.texto).toContain("AB123CD");
    expect(mensaje?.texto).toContain("Lavadero, Local 2");
    expect(mensaje?.texto).toContain("$30.000");
    expect(ultimoLavado(listo, lavado.clienteId)).toMatchObject({ local: 2, id: lavado.id });
  });

  it("tocar dos veces no manda dos mensajes", () => {
    const { e, lavado } = cargar(nuevo());
    const una = marcarListo(e, lavado.id);
    expect(marcarListo(una, lavado.id)).toBe(una);
  });
});

describe("reporte (criterio 6)", () => {
  it("suma lo que se cargó en la reunión, recién cuando está listo", () => {
    const { e, lavado } = cargar(nuevo());
    const antes = resumenDelDia(e).locales[1];
    const despues = resumenDelDia(marcarListo(e, lavado.id)).locales[1];
    expect(despues.total - antes.total).toBe(30000);
    expect(despues.autos - antes.autos).toBe(1);
  });

  it("cuadra con los lavados y compara contra el mismo día de la semana anterior", () => {
    const e = cerrarDia(nuevo());
    const r = resumenDelDia(e);
    const suma = (desde: number) =>
      e.lavados
        .filter((l) => l.listo !== null && l.listo >= desde && l.listo < desde + 86_400_000)
        .reduce((t, l) => t + l.importe, 0);
    expect(r.total).toBe(suma(HOY));
    expect(r.totalAntes).toBe(suma(HOY - 7 * 86_400_000));
    expect(r.totalAntes).toBeGreaterThan(0);
    expect(r.autos).toBe(25);
  });

  it("a las 21 le llega al dueño una sola vez y no quedan autos adentro", () => {
    const e = cerrarDia(nuevo());
    expect(e.ahora).toBe(HOY + 21 * 3_600_000);
    expect(e.chatDueno).toHaveLength(1);
    expect(e.chatDueno[0].texto).toContain("Local 1");
    expect(e.chatDueno[0].texto).toContain("Local 2");
    expect(e.lavados.every((l) => l.listo !== null)).toBe(true);
    expect(cerrarDia(e)).toBe(e);
  });
});

/** Cargó, se fue y no volvió: a los 30 días el equipo lo recontacta con la promo. */
function recontactado() {
  const { e, lavado } = cargar(nuevo());
  const futuro = adelantarDias(adelantarDias(marcarListo(e, lavado.id), 15), 15);
  const aviso = delLocal(futuro, 2).avisos.find((a) => a.clienteId === lavado.clienteId && a.tipo === "recontactar");
  if (!aviso) throw new Error("no hubo aviso para recontactar");
  return mandarPromoRecontacto(futuro, 2, aviso.id);
}

describe("recompra (criterio 4)", () => {
  it("a los 15 días le escribe al que no volvió, sin descuento, y no a los que siguen viniendo", () => {
    const { e, lavado } = cargar(nuevo());
    const futuro = adelantarDias(marcarListo(e, lavado.id), 15);
    const texto = chatDe(futuro, 2, lavado.clienteId).at(-1)?.texto ?? "";
    expect(texto).toContain("Hace 15 días que no pasás por Lavadero");
    expect(texto).not.toContain("%");
    const habitual = futuro.clientes.find((c) => c.habitual);
    const textos = [...chatDe(futuro, 1, habitual?.id ?? ""), ...chatDe(futuro, 2, habitual?.id ?? "")].map((m) => m.texto);
    expect(textos.some((t) => t.includes("no pasás"))).toBe(false);
  });

  it("el recordatorio dice cómo darse de baja, como la promo", () => {
    const { e, lavado } = cargar(nuevo());
    const futuro = adelantarDias(marcarListo(e, lavado.id), 15);
    expect(chatDe(futuro, 2, lavado.clienteId).at(-1)?.texto).toContain("Si no querés recibir promos, respondé BAJA.");
  });

  it("el día nuevo también tiene autos y semana anterior para comparar", () => {
    const r = resumenDelDia(adelantarDias(nuevo(), 15));
    expect(r.total).toBeGreaterThan(0);
    expect(r.totalAntes).toBeGreaterThan(0);
  });

  it("no repite el recordatorio si se vuelve a adelantar", () => {
    const { e, lavado } = cargar(nuevo());
    const uno = adelantarDias(marcarListo(e, lavado.id), 15);
    const dos = adelantarDias(uno, 10);
    expect(chatDe(dos, 2, lavado.clienteId)).toHaveLength(chatDe(uno, 2, lavado.clienteId).length);
  });

  it("el descuento prometido se aplica una vez, en el próximo lavado", () => {
    const vuelve = cargar(recontactado());
    expect(vuelve.lavado.importe).toBe(25500);
    const otra = cargar(marcarListo(vuelve.e, vuelve.lavado.id));
    expect(otra.lavado.importe).toBe(30000);
  });
});

describe("servicios y adicionales (S5)", () => {
  it("el importe suma el servicio y cada adicional, y el aviso los nombra", () => {
    const { e, lavado } = cargar(nuevo(), { ...DATOS, servicio: "premium", extras: ["motor", "matafuego"] });
    expect(lavado).toMatchObject({ servicio: "premium", extras: ["motor", "matafuego"], importe: 98000 });
    const texto = chatDe(marcarListo(e, lavado.id), 2, lavado.clienteId).at(-1)?.texto ?? "";
    expect(texto).toContain("Premium + motor + recarga de matafuego: $98.000");
  });

  it("sin adicionales, el importe es el del servicio", () => {
    expect(cargar(nuevo()).lavado).toMatchObject({ extras: [], importe: 30000 });
  });

  it("el descuento prometido se aplica al total, adicionales incluidos", () => {
    const vuelve = cargar(recontactado(), { ...DATOS, servicio: "premium", extras: ["motor"] });
    expect(vuelve.lavado.importe).toBe(66300);
  });
});

describe("buscar por teléfono (S6)", () => {
  it("encuentra al cliente aunque el teléfono se escriba distinto", () => {
    const base = nuevo();
    const cliente = base.clientes[3];
    const escrito = `0${cliente.telefono.slice(0, 4)} 15 ${cliente.telefono.slice(4)}`;
    expect(clientesConTelefono(base, escrito).map((c) => c.id)).toEqual([cliente.id]);
  });

  it("no encuentra nada con un teléfono nuevo o incompleto", () => {
    expect(clientesConTelefono(nuevo(), "351 999 0000")).toEqual([]);
    expect(clientesConTelefono(nuevo(), "351")).toEqual([]);
  });
});

describe("notas del cliente (S7)", () => {
  it("guarda la nota sin espacios de más", () => {
    const { e, lavado } = cargar(nuevo(), { ...DATOS, nota: "  sin siliconas  " });
    expect(e.clientes.find((c) => c.id === lavado.clienteId)?.nota).toBe("sin siliconas");
  });

  it("la próxima visita conserva la nota si no se toca, y la borra si se vacía", () => {
    const uno = cargar(nuevo(), { ...DATOS, nota: "no tocar baúl" });
    const dos = cargar(marcarListo(uno.e, uno.lavado.id));
    expect(dos.e.clientes.find((c) => c.id === dos.lavado.clienteId)?.nota).toBe("no tocar baúl");
    const tres = cargar(marcarListo(dos.e, dos.lavado.id), { ...DATOS, nota: " " });
    expect(tres.e.clientes.find((c) => c.id === tres.lavado.clienteId)?.nota).toBeNull();
  });

  it("un cliente nuevo sin nota queda sin nota", () => {
    const { e, lavado } = cargar(nuevo());
    expect(e.clientes.find((c) => c.id === lavado.clienteId)?.nota).toBeNull();
  });
});
