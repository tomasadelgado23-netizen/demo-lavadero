import { describe, expect, it } from "vitest";
import { cargarAuto, editarAvisoListo, editarDiasCera } from "./acciones";
import { adelantarDias } from "./pruebas/adelantar";
import { delLocal } from "./cambios";
import { chatDe } from "./consultas";
import { AVISO_LISTO_ORIGINAL } from "./negocio";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado } from "./tipos";
import { secarYListo } from "./pruebas/listo";

const HOY = Date.UTC(2026, 11, 8);

function cargado(e: Estado, servicio: "tradicional" | "premium" = "tradicional") {
  const r = cargarAuto(e, { patente: "AB123CD", telefono: "3515551234", servicio, local: 2, nombre: "Rita Benítez" });
  if (!r.ok) throw new Error("no cargó");
  return { e: r.estado, lavado: r.estado.lavados.at(-1) as Lavado };
}

describe("aviso de auto listo editable (S24)", () => {
  it("de entrada, el aviso es el de siempre", () => {
    const e = crearSemilla(HOY);
    expect(delLocal(e, 1).avisoListo).toBe(AVISO_LISTO_ORIGINAL);
    expect(delLocal(e, 2).avisoListo).toBe(AVISO_LISTO_ORIGINAL);
    const { e: x, lavado } = cargado(e);
    const texto = chatDe(secarYListo(x, lavado.id), 2, lavado.clienteId).at(-1)?.texto;
    expect(texto).toBe("¡Hola, Rita! 🚗 Tu auto AB123CD ya está listo.\nPasalo a buscar por Lavadero, Local 2.\n\nTradicional: $30.000");
  });

  it("el dueño lo cambia en un local y las marcas se completan con cada auto; el otro local sigue igual", () => {
    const r = editarAvisoListo(crearSemilla(HOY), 2, "  {saludo} El {patente} ya brilla en {local}. {trabajo}, {precio}.  ");
    if (!r.ok) throw new Error("no guardó");
    expect(delLocal(r.estado, 1).avisoListo).toBe(AVISO_LISTO_ORIGINAL);
    const { e, lavado } = cargado(r.estado);
    const mensaje = chatDe(secarYListo(e, lavado.id), 2, lavado.clienteId).at(-1);
    expect(mensaje?.texto).toBe("¡Hola, Rita! El AB123CD ya brilla en Local 2. Tradicional, $30.000.");
    expect(mensaje).not.toHaveProperty("foto");
  });

  it("sin la patente o vacío, no se guarda", () => {
    const e = crearSemilla(HOY);
    expect(editarAvisoListo(e, 2, "Ya está tu auto")).toEqual({
      ok: false,
      errores: { aviso: "El aviso tiene que decir qué auto es: dejá {patente} en el texto." },
    });
    expect(editarAvisoListo(e, 2, "   ")).toEqual({ ok: false, errores: { aviso: "Escribí el aviso, por ejemplo: {saludo} Tu auto {patente} ya está listo." } });
  });

  it("volver al original", () => {
    const r = editarAvisoListo(crearSemilla(HOY), 2, "Listo el {patente}");
    if (!r.ok) throw new Error("no guardó");
    const vuelta = editarAvisoListo(r.estado, 2, AVISO_LISTO_ORIGINAL);
    expect(vuelta.ok && delLocal(vuelta.estado, 2).avisoListo).toBe(AVISO_LISTO_ORIGINAL);
  });
});

describe("recordatorio del premium configurable (S25)", () => {
  /** El premium se hizo en el Local 2: el aviso es de ese local. */
  const avisosPremium = (e: Estado, clienteId: string) => delLocal(e, 2).avisos.filter((a) => a.clienteId === clienteId && a.tipo === "premium");

  it("de entrada son 60 días; con 45 en su local, el aviso sale a los 45", () => {
    const base = crearSemilla(HOY);
    expect(delLocal(base, 2).diasCera).toBe(60);
    const { e, lavado } = cargado(base, "premium");
    const listo = secarYListo(e, lavado.id);
    expect(avisosPremium(adelantarDias(listo, 45), lavado.clienteId)).toHaveLength(0);

    // Cambiarlo en el otro local no adelanta este aviso.
    const enOtro = editarDiasCera(listo, 1, " 45 ");
    if (!enOtro.ok) throw new Error("no guardó");
    expect(avisosPremium(adelantarDias(enOtro.estado, 45), lavado.clienteId)).toHaveLength(0);

    const r = editarDiasCera(listo, 2, " 45 ");
    if (!r.ok) throw new Error("no guardó");
    expect(delLocal(r.estado, 2).diasCera).toBe(45);
    expect(delLocal(r.estado, 1).diasCera).toBe(60);
    expect(avisosPremium(adelantarDias(r.estado, 45), lavado.clienteId)).toHaveLength(1);
  });

  it.each(["", "0", "6", "366", "abc", "30,5"])("no acepta «%s»", (texto) => {
    expect(editarDiasCera(crearSemilla(HOY), 2, texto)).toEqual({ ok: false, errores: { dias: "Poné los días, entre 7 y 365." } });
  });
});
