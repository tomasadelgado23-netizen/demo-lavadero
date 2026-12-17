// El cierre de las 21 con las etapas de la reunión del 16/12: el que está en
// secado ya no ocupa lugar de lavado (S1), y la fila de espera entra por hora
// de salida y, sin hora, por llegada (S5), igual que en el Mostrador.
import { describe, expect, it } from "vitest";
import { cargarAuto, cerrarDia, pasarASecado, type DatosAuto } from "./acciones";
import { MINUTO } from "./formato";
import { HOY, vacio } from "./pruebas/locales";
import { de } from "./pruebas/lugares";
import type { Estado, Lavado } from "./tipos";

const a = (horas: number, minutos = 0) => HOY + (horas * 60 + minutos) * MINUTO;
let n = 0;
/** Carga en el Local 2 a la hora `momento` (cargar pasa un minuto). */
function cargaA(e: Estado, momento: number, cambio: Partial<DatosAuto> = {}) {
  const k = n++;
  const r = cargarAuto({ ...e, ahora: momento - MINUTO }, {
    patente: `AK${String(100 + k).padStart(3, "0")}CI`, telefono: `35155560${String(k % 100).padStart(2, "0")}`,
    servicio: "tradicional", local: 2, nombre: `Cliente ${k}`, ...cambio,
  });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, l: r.estado.lavados.at(-1) as Lavado, esperando: r.esperando };
}

describe("«Ir a las 21 hs» con secado y hora de salida", () => {
  it("el que está en secado no ocupa lugar: el que espera entra cuando termina el primero que se lava", () => {
    // Tres lugares. El premium (listo 17:50) pasa a secado y entra otro; el que llega después espera.
    const p = cargaA(vacio(), a(17), { servicio: "premium" });
    const x = cargaA(p.e, a(17, 5));
    const y = cargaA(x.e, a(17, 10));
    const seco = pasarASecado({ ...y.e, ahora: a(17, 10) }, p.l.id);
    const z = cargaA(seco, a(17, 12));
    const espera = cargaA(z.e, a(17, 20));
    expect(espera.esperando).toBe(true);
    const cerrado = cerrarDia(espera.e);
    // Se libera el lugar del que entró 17:05 (tradicional, 17:35), no el del secado.
    expect(de(cerrado, espera.l.id)).toMatchObject({ empezo: a(17, 35), listo: a(18, 5) });
  });

  it("la fila entra por hora de salida y, sin hora, por llegada", () => {
    const x = cargaA(vacio(), a(17));
    const y = cargaA(x.e, a(17, 5));
    const z = cargaA(y.e, a(17, 10));
    const sinHora = cargaA(z.e, a(17, 20));
    const conHora = cargaA(sinHora.e, a(17, 22), { salida: "18:00" });
    const cerrado = cerrarDia(conHora.e);
    expect(de(cerrado, conHora.l.id)).toMatchObject({ empezo: a(17, 30), listo: a(18) });
    expect(de(cerrado, sinHora.l.id)).toMatchObject({ empezo: a(17, 35), listo: a(18, 5) });
  });
});
