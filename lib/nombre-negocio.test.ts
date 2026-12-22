import { describe, expect, it } from "vitest";
import { avisarPromo, crearPromo, destinatariosDelLocal, editarAvisoListo, editarNegocio } from "./acciones";
import { adelantarDias } from "./pruebas/adelantar";
import { delLocal } from "./cambios";
import { chatDe } from "./consultas";
import { AVISO_LISTO_ORIGINAL, NEGOCIO } from "./negocio";
import { DATOS, cargar, nuevo } from "./pruebas/acciones";
import { mandarPromoRecontacto } from "./seguimiento";
import type { Estado } from "./tipos";
import { secarYListo } from "./pruebas/listo";

const SIERRAS = "Lavadero Sierras";
const renombrado = (e = nuevo()) => {
  const r = editarNegocio(e, `  Lavadero   Sierras `);
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
};
const ultimo = (e: Estado, local: 1 | 2, id: string) => chatDe(e, local, id).at(-1)?.texto ?? "";

describe("nombre del negocio (S8)", () => {
  it("arranca como «Lavadero» y el aviso de listo dice el local y el negocio", () => {
    const e = nuevo();
    expect(NEGOCIO).toBe("Lavadero");
    expect(e.negocio).toBe("Lavadero");
    const { e: x, lavado } = cargar(e);
    expect(ultimo(secarYListo(x, lavado.id), 2, lavado.clienteId)).toBe(
      "¡Hola, Rita! 🚗 Tu auto AB123CD ya está listo.\nPasalo a buscar por Lavadero, Local 2.\n\nTradicional: $30.000",
    );
  });

  it("con otro nombre, el aviso de listo lo usa en los dos locales", () => {
    const e = renombrado();
    expect(e.negocio).toBe(SIERRAS);
    const enDos = cargar(e);
    expect(ultimo(secarYListo(enDos.e, enDos.lavado.id), 2, enDos.lavado.clienteId)).toBe(
      "¡Hola, Rita! 🚗 Tu auto AB123CD ya está listo.\nPasalo a buscar por Lavadero Sierras, Local 2.\n\nTradicional: $30.000",
    );
    const enUno = cargar(e, { ...DATOS, local: 1 });
    expect(ultimo(secarYListo(enUno.e, enUno.lavado.id), 1, enUno.lavado.clienteId)).toContain("por Lavadero Sierras, Local 1.");
  });

  it("un aviso propio con {negocio} también lo completa", () => {
    const r = editarAvisoListo(renombrado(), 2, "{saludo} El {patente} ya brilla en {negocio}, {local}.");
    if (!r.ok) throw new Error("no guardó");
    const { e, lavado } = cargar(r.estado);
    expect(ultimo(secarYListo(e, lavado.id), 2, lavado.clienteId)).toBe("¡Hola, Rita! El AB123CD ya brilla en Lavadero Sierras, Local 2.");
    expect(delLocal(r.estado, 1).avisoListo).toBe(AVISO_LISTO_ORIGINAL);
  });

  it("las promos y el seguimiento de los que no vuelven usan el nombre", () => {
    const e = renombrado();
    const trae = avisarPromo(e, 1, "traeTuAuto");
    expect(ultimo(trae, 1, destinatariosDelLocal(e, 1)[0]?.id ?? "")).toContain(`Te esperamos en ${SIERRAS}, Local 1,`);

    const conPromo = crearPromo(e, 1, { tipo: "segundoAuto", descuento: 30 });
    if (!conPromo.ok) throw new Error("no creó");
    const promo = delLocal(conPromo.estado, 1).promos[0];
    const segundo = avisarPromo(conPromo.estado, 1, promo.id);
    expect(ultimo(segundo, 1, destinatariosDelLocal(conPromo.estado, 1)[0]?.id ?? "")).toContain(`En ${SIERRAS}, si traés otro auto`);

    const { e: x, lavado } = cargar(e);
    const a15 = adelantarDias(secarYListo(x, lavado.id), 15);
    expect(ultimo(a15, 2, lavado.clienteId)).toContain(`Hace 15 días que no pasás por ${SIERRAS}.`);
    const a30 = adelantarDias(a15, 15);
    const aviso = delLocal(a30, 2).avisos.find((a) => a.clienteId === lavado.clienteId && a.tipo === "recontactar");
    if (!aviso) throw new Error("no hubo aviso");
    expect(ultimo(mandarPromoRecontacto(a30, 2, aviso.id), 2, lavado.clienteId)).toContain(`Te extrañamos en ${SIERRAS}.`);
  });

  it("acepta hasta 40 letras, contando un emoji como una", () => {
    const cuarenta = "L".repeat(39) + "🚗";
    const r = editarNegocio(nuevo(), cuarenta);
    expect(r.ok && r.estado.negocio).toBe(cuarenta);
  });

  it.each([
    ["", "Escribí el nombre del negocio, por ejemplo: Lavadero Sierras."],
    ["    ", "Escribí el nombre del negocio, por ejemplo: Lavadero Sierras."],
    ["L".repeat(41), "Usá un nombre más corto: hasta 40 letras."],
  ])("no acepta «%s» y deja el nombre como estaba", (texto, error) => {
    const e = renombrado();
    expect(editarNegocio(e, texto)).toEqual({ ok: false, errores: { negocio: error } });
    expect(e.negocio).toBe(SIERRAS);
  });
});
