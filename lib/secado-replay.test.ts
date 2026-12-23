import { expect, it } from "vitest";
import { cargarEstado } from "./servidor/comandos";
import { vacio } from "./pruebas/locales";
it("aceptadas de antes del secado obligatorio se siguen reaplicando", async () => {
  const base = vacio(); const h = base.ahora + 60_000;
  const id = "11111111-1111-4111-8111-111111111111";
  const cmds = [
    { id, tipo: "cargarAuto", datos: { patente: "AB123CD", telefono: "3515551234", servicio: "tradicional", local: 1, nombre: "Rita" } },
    { id: "22222222-2222-4222-8222-222222222222", tipo: "marcarListo", datos: { lavadoId: id, avisar: false } },
    { id: "33333333-3333-4333-8333-333333333333", tipo: "cobrar", datos: { lavadoId: id, medio: "efectivo" } },
  ].map((c, i) => ({ ...c, seq: i + 1, hora: new Date(h + i * 60_000), local: 1, usuarioId: "u1" }));
  const { estado } = await cargarEstado({ ultimaInstantanea: async () => ({ seq: 0, estado: base }), aceptadasDesde: async () => cmds } as never);
  expect(estado.fallidas).toBeUndefined();
  expect(estado.lavados.find((l) => l.id === id)?.cobro?.medio).toBe("efectivo");
});
