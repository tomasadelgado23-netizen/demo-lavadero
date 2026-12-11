import { describe, expect, it } from "vitest";
import { adelantarDias, cargarAuto, editarAvisoListo, editarDiasCera, marcarListo } from "./acciones";
import { AVISO_LISTO_ORIGINAL } from "./negocio";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado } from "./tipos";

const HOY = Date.UTC(2026, 11, 8);

function cargado(e: Estado, servicio: "tradicional" | "premium" = "tradicional") {
  const r = cargarAuto(e, { patente: "AB123CD", telefono: "3515551234", servicio, local: 2 });
  if (!r.ok) throw new Error("no cargó");
  return { e: r.estado, lavado: r.estado.lavados.at(-1) as Lavado };
}

describe("aviso de auto listo editable (S24)", () => {
  it("de entrada, el aviso es el de siempre", () => {
    const e = crearSemilla(HOY);
    expect(e.avisoListo).toBe(AVISO_LISTO_ORIGINAL);
    const { e: x, lavado } = cargado(e);
    const texto = marcarListo(x, lavado.id).chats[lavado.clienteId].at(-1)?.texto;
    expect(texto).toBe("¡Hola! 🚗 Tu auto AB123CD ya está listo.\nPasalo a buscar por Lavadero Sierras, Local 2.\n\nTradicional: $30.000");
  });

  it("el dueño lo cambia y las marcas se completan con cada auto", () => {
    const r = editarAvisoListo(crearSemilla(HOY), "  {saludo} El {patente} ya brilla en {local}. {trabajo}, {precio}.  ");
    if (!r.ok) throw new Error("no guardó");
    const { e, lavado } = cargado(r.estado);
    const mensaje = marcarListo(e, lavado.id).chats[lavado.clienteId].at(-1);
    expect(mensaje?.texto).toBe("¡Hola! El AB123CD ya brilla en Local 2. Tradicional, $30.000.");
    expect(mensaje).not.toHaveProperty("foto");
  });

  it("sin la patente o vacío, no se guarda", () => {
    const e = crearSemilla(HOY);
    expect(editarAvisoListo(e, "Ya está tu auto")).toEqual({
      ok: false,
      errores: { aviso: "El aviso tiene que decir qué auto es: dejá {patente} en el texto." },
    });
    expect(editarAvisoListo(e, "   ")).toEqual({ ok: false, errores: { aviso: "Escribí el aviso, por ejemplo: {saludo} Tu auto {patente} ya está listo." } });
  });

  it("volver al original", () => {
    const r = editarAvisoListo(crearSemilla(HOY), "Listo el {patente}");
    if (!r.ok) throw new Error("no guardó");
    const vuelta = editarAvisoListo(r.estado, AVISO_LISTO_ORIGINAL);
    expect(vuelta.ok && vuelta.estado.avisoListo).toBe(AVISO_LISTO_ORIGINAL);
  });
});

describe("recordatorio del premium configurable (S25)", () => {
  const avisosPremium = (e: Estado, clienteId: string) => e.avisos.filter((a) => a.clienteId === clienteId && a.tipo === "premium");

  it("de entrada son 60 días; con 45, el aviso sale a los 45", () => {
    const base = crearSemilla(HOY);
    expect(base.diasCera).toBe(60);
    const { e, lavado } = cargado(base, "premium");
    const listo = marcarListo(e, lavado.id);
    expect(avisosPremium(adelantarDias(listo, 45), lavado.clienteId)).toHaveLength(0);

    const r = editarDiasCera(listo, " 45 ");
    if (!r.ok) throw new Error("no guardó");
    expect(r.estado.diasCera).toBe(45);
    expect(avisosPremium(adelantarDias(r.estado, 45), lavado.clienteId)).toHaveLength(1);
  });

  it.each(["", "0", "6", "366", "abc", "30,5"])("no acepta «%s»", (texto) => {
    expect(editarDiasCera(crearSemilla(HOY), texto)).toEqual({ ok: false, errores: { dias: "Poné los días, entre 7 y 365." } });
  });
});
