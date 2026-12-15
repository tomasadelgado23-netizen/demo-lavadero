import { describe, expect, it } from "vitest";
import { mandarMensajeLibre } from "./acciones";
import { chatDe, clientesDe } from "./consultas";
import { crearSemilla } from "./semilla";

const nuevo = () => crearSemilla(Date.UTC(2026, 11, 8));

describe("mensaje libre (S27)", () => {
  it("le llega a todos los del local menos a los que pidieron la baja, con {saludo} completo y la baja al final", () => {
    const base = nuevo();
    const delLocal = clientesDe(base, 2);
    const baja = delLocal[0];
    const e = { ...base, clientes: base.clientes.map((c) => (c.id === baja.id ? { ...c, sinPromos: true } : c)) };
    const r = mandarMensajeLibre(e, 2, "  {saludo} Este sábado abrimos hasta las 21.  ");
    if (!r.ok) throw new Error("no mandó");
    const otro = delLocal.find((c) => c.nombre && c.id !== baja.id)!;
    expect(chatDe(r.estado, 2, otro.id).at(-1)?.texto).toBe(
      `¡Hola, ${otro.nombre!.split(" ")[0]}! Este sábado abrimos hasta las 21.\n\nSi no querés recibir promos, respondé BAJA.`,
    );
    expect(chatDe(r.estado, 2, baja.id).at(-1)?.texto ?? "").not.toContain("sábado");
    const recibieron = r.estado.clientes.filter((c) => chatDe(r.estado, 2, c.id).at(-1)?.texto.includes("sábado"));
    expect(recibieron).toHaveLength(delLocal.length - 1);
  });

  it("vacío no se manda", () => {
    expect(mandarMensajeLibre(nuevo(), 1, "   ")).toEqual({ ok: false, errores: { mensaje: "Escribí el mensaje." } });
  });
});
