import { describe, expect, it } from "vitest";
import { mandarMensajeLibre } from "./acciones";
import { crearSemilla } from "./semilla";

const nuevo = () => crearSemilla(Date.UTC(2026, 11, 8));

describe("mensaje libre (S27)", () => {
  it("le llega a todos menos a los que pidieron la baja, con {saludo} completo y la baja al final", () => {
    const base = nuevo();
    const baja = base.clientes[0];
    const e = { ...base, clientes: base.clientes.map((c) => (c.id === baja.id ? { ...c, sinPromos: true } : c)) };
    const r = mandarMensajeLibre(e, "  {saludo} Este sábado abrimos hasta las 21.  ");
    if (!r.ok) throw new Error("no mandó");
    const otro = base.clientes.find((c) => c.nombre && c.id !== baja.id)!;
    expect(r.estado.chats[otro.id].at(-1)?.texto).toBe(
      `¡Hola, ${otro.nombre!.split(" ")[0]}! Este sábado abrimos hasta las 21.\n\nSi no querés recibir promos, respondé BAJA.`,
    );
    expect(r.estado.chats[baja.id]?.at(-1)?.texto ?? "").not.toContain("sábado");
    const recibieron = r.estado.clientes.filter((c) => r.estado.chats[c.id]?.at(-1)?.texto.includes("sábado"));
    expect(recibieron).toHaveLength(base.clientes.length - 1);
  });

  it("vacío no se manda", () => {
    expect(mandarMensajeLibre(nuevo(), "   ")).toEqual({ ok: false, errores: { mensaje: "Escribí el mensaje." } });
  });
});
