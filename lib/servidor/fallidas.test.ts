import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { intentar } from "@/lib/comandos";
import { MINUTO } from "@/lib/formato";
import type { Estado } from "@/lib/tipos";
import { crearBaseDePrueba, crearUsuarioDePrueba, type BaseDePrueba } from "@/test/base-de-prueba";
import { USUARIO_SISTEMA, accesoA, type Contexto } from "./acceso";
import { CADA_INSTANTANEA, atenderEstado, procesarComandos } from "./comandos";
import { acciones, instantaneas } from "./esquema";
import { REAPLICAR_FALLIDA, reaplicarFallidas, simularFallidas } from "./fallidas";

// `intentar` de verdad, envuelto: el test hace que una regla «vieja» no deje aplicar una acción y después la arregla.
vi.mock("@/lib/comandos", async (original) => {
  const real = await original<typeof import("@/lib/comandos")>();
  return { ...real, intentar: vi.fn(real.intentar) };
});

/**
 * Reaplicar a mano las `fallidas` (el script `scripts/reaplicar-fallidas.ts`),
 * contra Postgres (PGlite). Nunca se aplican solas al cargar: se simula primero
 * y se reaplican al final del log, como acciones nuevas del sistema.
 */

let base: BaseDePrueba;
let dueno: Contexto;
const HORA = Date.UTC(2026, 11, 10, 12);
/** El reloj del servidor, días después de `HORA`: ningún comando de prueba queda «adelantado», sin importar la fecha de la máquina. */
const SERVIDOR = new Date(Date.UTC(2026, 11, 20));
let numero = 0;
const nuevoId = () => `00000000-0000-4000-8000-${String(++numero).padStart(12, "0")}`;
const comando = (tipo: string, datos: unknown) => ({ id: nuevoId(), tipo, datos, hora: HORA + numero * MINUTO });

beforeAll(async () => {
  base = await crearBaseDePrueba();
  const id = await crearUsuarioDePrueba(base.db, "dueno@lavadero.test", { rol: "dueno", local: null });
  dueno = (await accesoA(base.db).contextoDe({ user: { id } }))!;
});
afterAll(async () => {
  await base.cerrar();
});
beforeEach(async () => {
  await base.cliente.exec("DELETE FROM acciones; DELETE FROM instantaneas;");
});

const estado = async () => ((await (await atenderEstado(base.db, dueno, new URLSearchParams())).json()) as { estado: Estado }).estado;
const filas = async () => base.db.select().from(acciones);

/**
 * Dos fallidas ya dentro de una instantánea: un cobro (después se cobró el
 * mismo auto con débito) y una cuenta (nada la tocó después).
 */
async function conFallidas() {
  const { intentar: real } = await vi.importActual<typeof import("@/lib/comandos")>("@/lib/comandos");
  const carga = comando("cargarAuto", { patente: "AB123CD", telefono: "0351 15 555 1234", servicio: "tradicional", local: 1, nombre: "Rita Benítez", salida: "18:00" });
  // Secar es obligatorio (reunión en Alvear): «A secado» antes de «Listo».
  const seco = comando("pasarASecado", { lavadoId: carga.id });
  const listo = comando("marcarListo", { lavadoId: carga.id, avisar: false });
  await procesarComandos(base.db, dueno, [carga, seco, listo], SERVIDOR);
  const cobro = comando("cobrar", { lavadoId: carga.id, medio: "efectivo" });
  const cuenta = comando("agregarCuenta", { nombre: "Cuenta Arreglada" });
  const rotas = new Set([cobro.id, cuenta.id]);
  vi.mocked(intentar).mockImplementation((e, c) => (rotas.has(c.id) ? { ok: false, motivo: "Regla vieja." } : real(e, c)));
  const acceso = accesoA(base.db);
  await acceso.guardarAccion(dueno, { ...cobro, hora: new Date(cobro.hora), local: 1 });
  const debito = comando("cobrar", { lavadoId: carga.id, medio: "debito" });
  await procesarComandos(base.db, dueno, [debito], SERVIDOR);
  await acceso.guardarAccion(dueno, { ...cuenta, hora: new Date(cuenta.hora), local: null });
  await procesarComandos(
    base.db,
    dueno,
    Array.from({ length: CADA_INSTANTANEA }, (_, i) => comando("agregarCuenta", { nombre: `Cuenta ${i}` })),
    SERVIDOR,
  );
  expect(await base.db.select().from(instantaneas)).toHaveLength(1);
  // El deploy que arregla la regla: igual no se aplican solas.
  vi.mocked(intentar).mockImplementation(real);
  return { carga, cobro, cuenta, debito };
}

describe("reaplicar fallidas (a mano, con el script)", () => {
  it("simular: dice cuáles se aplicarían ahora y qué aceptadas posteriores tocaron lo mismo, sin guardar nada", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { carga, cobro, cuenta, debito } = await conFallidas();
      const antes = (await filas()).length;
      const s = await simularFallidas(base.db);
      expect(s).toEqual([
        expect.objectContaining({ id: cobro.id, tipo: "cobrar", aplicaria: false, motivoAhora: expect.any(String), tocadas: [expect.objectContaining({ id: debito.id, tipo: "cobrar" })] }),
        expect.objectContaining({ id: cuenta.id, tipo: "agregarCuenta", aplicaria: true, motivoAhora: null, tocadas: [] }),
      ]);
      expect(s[0].tocadas.map((t) => t.id)).not.toContain(carga.id);
      // Solo las elegidas.
      expect((await simularFallidas(base.db, [cuenta.id])).map((f) => f.id)).toEqual([cuenta.id]);
      expect((await filas()).length).toBe(antes);
      expect((await estado()).fallidas?.map((f) => f.id)).toEqual([cobro.id, cuenta.id]);
    } finally {
      error.mockRestore();
    }
  });

  it("aplicar: la elegida entra al final del log como acción nueva del sistema (con su hora original en los datos) y sale de `fallidas`; repetirlo no hace nada", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { cobro, cuenta } = await conFallidas();
      const ultimo = Math.max(...(await filas()).map((f) => f.seq));
      const [r] = await reaplicarFallidas(base.db, [cuenta.id]);
      expect(r).toEqual({ id: cuenta.id, nuevoId: expect.stringMatching(/^[0-9a-f-]{36}$/), resultado: "aplicada", motivo: null });
      const nueva = (await filas()).find((f) => f.id === r.nuevoId)!;
      expect(nueva).toMatchObject({
        tipo: REAPLICAR_FALLIDA,
        usuarioId: USUARIO_SISTEMA,
        aceptada: true,
        datos: { id: cuenta.id, tipo: "agregarCuenta", datos: cuenta.datos, hora: cuenta.hora },
      });
      expect(nueva.seq).toBeGreaterThan(ultimo);
      let e = await estado();
      expect((e.cuentas ?? []).filter((c) => c === "Cuenta Arreglada")).toHaveLength(1);
      expect(e.fallidas?.map((f) => f.id)).toEqual([cobro.id]);

      // Idempotente: el mismo id nuevo, ninguna fila más, no se aplica dos veces.
      const cuantas = (await filas()).length;
      expect(await reaplicarFallidas(base.db, [cuenta.id])).toEqual([{ id: cuenta.id, nuevoId: r.nuevoId, resultado: "yaAplicada", motivo: null }]);
      expect((await filas()).length).toBe(cuantas);

      // La próxima instantánea la lleva aplicada y sin `fallidas` para ella.
      await procesarComandos(base.db, dueno, Array.from({ length: CADA_INSTANTANEA }, (_, i) => comando("agregarCuenta", { nombre: `Otra ${i}` })), SERVIDOR);
      expect(await base.db.select().from(instantaneas)).toHaveLength(2);
      e = await estado();
      expect((e.cuentas ?? []).filter((c) => c === "Cuenta Arreglada")).toHaveLength(1);
      expect(e.fallidas?.map((f) => f.id)).toEqual([cobro.id]);
    } finally {
      error.mockRestore();
    }
  });

  it("aplicar: la que todavía no se puede no se guarda (queda en `fallidas`), y un id que no es una fallida no hace nada", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { carga, cobro } = await conFallidas();
      const cuantas = (await filas()).length;
      const r = await reaplicarFallidas(base.db, [cobro.id, carga.id]);
      expect(r).toEqual([
        { id: cobro.id, nuevoId: expect.any(String), resultado: "falla", motivo: expect.any(String) },
        { id: carga.id, nuevoId: expect.any(String), resultado: "noEsFallida", motivo: null },
      ]);
      expect((await filas()).length).toBe(cuantas);
      expect((await estado()).fallidas?.map((f) => f.id)).toContain(cobro.id);
      expect((await estado()).lavados.find((l) => l.id === carga.id)?.cobro?.medio).toBe("debito");
    } finally {
      error.mockRestore();
    }
  });

  it("si la reaplicada vuelve a fallar al rearmar el estado: queda solo la fallida original (no una segunda con el id del sistema) y se avisa en el log", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { cobro, cuenta } = await conFallidas();
      const [r] = await reaplicarFallidas(base.db, [cuenta.id]);
      expect(r.resultado).toBe("aplicada");
      // Otro deploy rompe la regla otra vez: la reaplicada (después de la instantánea) ya no entra.
      const { intentar: real } = await vi.importActual<typeof import("@/lib/comandos")>("@/lib/comandos");
      vi.mocked(intentar).mockImplementation((e, c) => (c.id === cuenta.id ? { ok: false, motivo: "Regla rota de nuevo." } : real(e, c)));
      error.mockClear();
      const e = await estado();
      vi.mocked(intentar).mockImplementation(real);
      expect(e.fallidas?.map((f) => f.id)).toEqual([cobro.id, cuenta.id]);
      expect(e.cuentas ?? []).not.toContain("Cuenta Arreglada");
      expect(error.mock.calls.map((c) => String(c[0])).join("\n")).toContain(r.nuevoId);
    } finally {
      error.mockRestore();
    }
  });

  it("una fila `reaplicarFallida` que no es del sistema no reaplica nada: la fallida sigue y su cambio no entra", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { cuenta } = await conFallidas();
      const falsa = { id: nuevoId(), tipo: REAPLICAR_FALLIDA, datos: { id: cuenta.id, tipo: "agregarCuenta", datos: cuenta.datos, hora: cuenta.hora }, hora: new Date(HORA), local: null };
      await accesoA(base.db).guardarAccion(dueno, falsa);
      const e = await estado();
      expect(e.cuentas ?? []).not.toContain("Cuenta Arreglada");
      expect(e.fallidas?.map((f) => f.id)).toContain(cuenta.id);
    } finally {
      error.mockRestore();
    }
  });
});
