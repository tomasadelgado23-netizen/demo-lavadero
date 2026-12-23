import { describe, expect, it } from "vitest";
import { cerrarDia, crearPromo } from "./acciones";
import { recibirDeCliente } from "./bot";
import { aplicar, type Comando, type Pedido } from "./comandos";
import { MINUTO, inicioDelDia } from "./formato";
import { estadoDe } from "./lugares";
import { adelantarDias } from "./pruebas/adelantar";
import { DATOS, nuevo } from "./pruebas/acciones";
import { editarSeguimiento } from "./seguimiento";
import type { Aviso, Estado, LocalId, Mensaje } from "./tipos";

/**
 * El reloj es el de la acción (S5): lo que hace el encargado queda a la hora
 * del comando, sin un minuto de más. Un Listo a las 23:45:06 dice «23:45», y
 * uno a las 20:59:30 entra en el cierre de las 21.
 */

const bien = (r: { ok: true; estado: Estado } | { ok: false; errores: unknown }): Estado => {
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
};

/** Con recordatorios a mano en el Local 1, 15 días después (avisos de premium, recordatorio y recontactar) y una promo en el Local 2. */
function mundo(): Estado {
  const semilla = nuevo();
  const s = semilla.locales[1].seguimiento;
  const aMano = bien(
    editarSeguimiento(semilla, 1, {
      diasPrimeraVez: String(s.diasPrimeraVez),
      diasRecontactar: String(s.diasRecontactar),
      diasPerdido: String(s.diasPerdido),
      diasEntreMensajes: String(s.diasEntreMensajes),
      textoRecordatorio: s.textoRecordatorio,
      textoPromo: s.textoPromo,
      automatico: false,
    }),
  );
  return bien(crearPromo(adelantarDias(aMano, 15), 2, { tipo: "segundoAuto", descuento: 20 }, "promo-base"));
}

const base = mundo();
/** Con segundos: así se ve si algo le suma un minuto. */
const HORA = base.ahora + 5 * MINUTO + 6_000;
let n = 0;
const correr = (e: Estado, p: Pedido, hora = HORA) => aplicar(e, { ...p, id: `c${++n}`, hora, local: null } as Comando);
const aviso = (local: LocalId, tipo: Aviso["tipo"]) => base.locales[local].avisos.find((a) => a.tipo === tipo && !a.resuelto)!;
const mensajes = (e: Estado, local: LocalId): Mensaje[] => Object.values(e.locales[local].chats).flat();
const nuevosMensajes = (antes: Estado, despues: Estado, local: LocalId) => {
  const viejos = new Set(mensajes(antes, local).map((m) => m.id));
  return mensajes(despues, local).filter((m) => !viejos.has(m.id));
};
const lavando = base.lavados.find((l) => estadoDe(l) === "lavando" && !l.detailing)!;

describe("el reloj es la hora del comando, sin un minuto de más", () => {
  it("cargar un auto: entra a la hora del comando y el reloj queda ahí", () => {
    const e = correr(base, { tipo: "cargarAuto", datos: { ...DATOS, patente: "AC 999 ZZ" } });
    expect(e.lavados.at(-1)!.entro).toBe(HORA);
    expect(e.ahora).toBe(HORA);
  });

  it("Listo y avisar: listo y el aviso al cliente a la hora del comando", () => {
    // Secar es obligatorio (reunión en Alvear): un minuto antes pasó a secado.
    const secando = correr(base, { tipo: "pasarASecado", datos: { lavadoId: lavando.id } }, HORA - MINUTO);
    const e = correr(secando, { tipo: "marcarListo", datos: { lavadoId: lavando.id, avisar: true } });
    expect(e.lavados.find((l) => l.id === lavando.id)!.listo).toBe(HORA);
    expect(nuevosMensajes(base, e, lavando.local).map((m) => m.hora)).toEqual([HORA]);
    expect(e.ahora).toBe(HORA);
  });

  it("a secado: a la hora del comando", () => {
    const e = correr(base, { tipo: "pasarASecado", datos: { lavadoId: lavando.id } });
    expect(e.lavados.find((l) => l.id === lavando.id)!.secado).toBe(HORA);
    expect(e.ahora).toBe(HORA);
  });

  it("contar la caja: el arqueo a la hora del comando y el reloj queda ahí", () => {
    const e = correr(base, { tipo: "arquear", datos: { local: 1, contado: "1", nota: "prueba" } });
    expect(e.arqueos.at(-1)!.hora).toBe(HORA);
    expect(e.ahora).toBe(HORA);
  });

  it.each([
    ["avisarPromo", { tipo: "avisarPromo", datos: { local: 2, promoId: "promo-base" } }, 2],
    ["mandarMensajeLibre", { tipo: "mandarMensajeLibre", datos: { local: 1, texto: "{saludo} Abrimos el domingo." } }, 1],
    ["ofrecerPremium", { tipo: "ofrecerPremium", datos: { local: 1, avisoId: aviso(1, "premium").id } }, 1],
    ["aprobarRecordatorio", { tipo: "aprobarRecordatorio", datos: { local: 1, avisoId: aviso(1, "recordatorio").id } }, 1],
    ["mandarPromoRecontacto", { tipo: "mandarPromoRecontacto", datos: { local: 2, avisoId: aviso(2, "recontactar").id } }, 2],
  ] as [string, Pedido, LocalId][])("%s: cada mensaje sale a la hora del comando", (_, pedido, local) => {
    const e = correr(base, pedido);
    const nuevos = nuevosMensajes(base, e, local);
    expect(nuevos.length).toBeGreaterThan(0);
    expect(new Set(nuevos.map((m) => m.hora))).toEqual(new Set([HORA]));
    expect(e.ahora).toBe(HORA);
  });

  it("mandarAPerdidos: la promo a los perdidos, a la hora del comando", () => {
    // Bastantes días después, la semilla tiene perdidos en el Local 1.
    const lejos = adelantarDias(base, 90);
    const hora = lejos.ahora + 6_000;
    const e = correr(lejos, { tipo: "mandarAPerdidos", datos: { local: 1 } }, hora);
    const nuevos = nuevosMensajes(lejos, e, 1);
    expect(nuevos.length).toBeGreaterThan(0);
    expect(new Set(nuevos.map((m) => m.hora))).toEqual(new Set([hora]));
    expect(e.ahora).toBe(hora);
  });

  it("un mensaje del cliente queda a su hora", () => {
    const clienteId = base.clientes[0].id;
    const e = recibirDeCliente({ ...base, ahora: HORA }, 1, clienteId, "Hola");
    expect(e.locales[1].chats[clienteId].at(-1)!.hora).toBe(HORA);
    expect(e.ahora).toBe(HORA);
  });

  it("un Listo a las 20:59:30 entra en el cierre de las 21 (no lo pasa para después)", () => {
    const casi21 = inicioDelDia(base.ahora) + 20 * 60 * MINUTO + 59 * MINUTO + 30_000;
    const secando = correr(base, { tipo: "pasarASecado", datos: { lavadoId: lavando.id } }, casi21 - MINUTO);
    const e = correr(secando, { tipo: "marcarListo", datos: { lavadoId: lavando.id, avisar: false } }, casi21);
    expect(e.lavados.find((l) => l.id === lavando.id)!.listo).toBe(casi21);
    const cerrado = cerrarDia(e, false);
    expect(cerrado.chatDueno).toHaveLength(e.chatDueno.length + 1);
  });
});
