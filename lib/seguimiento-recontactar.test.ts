import { describe, expect, it } from "vitest";
import { adelantarDias, cerrarDia } from "./acciones";
import { resolverAviso } from "./bot";
import { delLocal } from "./cambios";
import { crearSemilla } from "./semilla";
import { escribirle, mandarAPerdidos, mandarPromoRecontacto, paraRecontactar, pasadosDeRitmo, perdidos, seguimientoDe } from "./seguimiento";
import { HOY, vacio, conCliente, de } from "./pruebas/seguimiento";

describe("sigue sin venir: aviso para recontactar", () => {
  // Cada 15, hace 20 y ya recibió el recordatorio. Al pasar 15 días va 35: más de 15 + 15.
  function recordado() {
    const e = adelantarDias(conCliente(vacio(), "juan", [5, 20, 35]), 15);
    expect(de(e, "juan").chat).toHaveLength(1);
    return adelantarDias(e, 15);
  }

  it("le llega al equipo con lo que hace falta para decidir", () => {
    const [aviso] = de(recordado(), "juan").abiertos;
    expect(aviso.tipo).toBe("recontactar");
    expect(aviso.texto).toBe("Juan (AB123CD) no vuelve hace 35 días, venía cada 15. ¿Lo recontactás?");
  });

  it("al adelantar el reloj, el aviso abierto cuenta los días de hoy, igual que Seguimiento", () => {
    const e = adelantarDias(recordado(), 15);
    const abiertos = de(e, "juan").abiertos;
    expect(abiertos).toHaveLength(1);
    expect(seguimientoDe(e, 1, "juan")?.dias).toBe(50);
    expect(abiertos[0].texto).toBe("Juan (AB123CD) no vuelve hace 50 días, venía cada 15. ¿Lo recontactás?");
  });

  it("«Mandar promo» le manda el descuento, que se cumple, y cierra el aviso", () => {
    const e = recordado();
    const [aviso] = de(e, "juan").abiertos;
    const x = mandarPromoRecontacto(e, 1, aviso.id);
    expect(de(x, "juan").chat.at(-1)?.texto).toContain("Tu próximo lavado tiene 15% de descuento");
    expect(x.clientes[0].descuento).toBe(15);
    expect(delLocal(x, 1).contactos.at(-1)).toMatchObject({ clienteId: "juan", tipo: "recontacto" });
    expect(de(x, "juan").abiertos).toHaveLength(0);
  });

  it("«Escribirle» abre su conversación y cuenta como recontactado", () => {
    const e = recordado();
    const [aviso] = de(e, "juan").abiertos;
    const x = escribirle(e, 1, aviso.id);
    expect(delLocal(x, 1).clienteActivo).toBe("juan");
    expect(delLocal(x, 1).contactos.at(-1)).toMatchObject({ clienteId: "juan", tipo: "recontacto" });
    expect(de(x, "juan").abiertos).toHaveLength(0);
  });

  it("«Ya vino / descartar» no lo vuelve a avisar hasta su próxima visita", () => {
    const e = recordado();
    const [aviso] = de(e, "juan").abiertos;
    const x = adelantarDias(resolverAviso(e, 1, aviso.id), 15);
    expect(de(x, "juan").avisos.filter((a) => a.tipo === "recontactar")).toHaveLength(1);
  });

  it("la cuenta para el dueño: «Hoy hay 1 cliente para recontactar», también a las 21", () => {
    const e = recordado();
    expect(paraRecontactar(e, 1)).toBe(1);
    expect(paraRecontactar(e, 2)).toBe(0);
    expect(cerrarDia(e).chatDueno.at(-1)?.texto).toContain("Hoy hay 1 cliente para recontactar.");
  });
});

describe("la cuenta de la pestaña Seguimiento", () => {
  it.each([1, 2] as const)("cuenta los que se pasaron de su ritmo en el Local %i, sin los perdidos, que van en otra lista", (local) => {
    const e = crearSemilla(HOY);
    const etapas = pasadosDeRitmo(e, local).map((s) => s.etapa);
    expect(etapas.every((x) => x === "atrasado" || x === "recontactar")).toBe(true);
    expect(pasadosDeRitmo(e, local).length + perdidos(e, local).length).toBe(
      e.clientes.filter((c) => {
        const s = seguimientoDe(e, local, c.id);
        return s && s.etapa !== "alDia";
      }).length,
    );
    expect(perdidos(e, local).length).toBeGreaterThan(0);
  });
});

describe("perdido", () => {
  it("pasados los 90 días sale de los avisos y queda en la lista aparte", () => {
    const e = adelantarDias(adelantarDias(conCliente(vacio(), "juan", [70, 85]), 15), 10);
    expect(de(e, "juan").abiertos).toHaveLength(0);
    expect(perdidos(e, 1).map((s) => s.cliente.id)).toEqual(["juan"]);
  });

  it("la campaña a los perdidos les manda la promo con descuento", () => {
    const e = mandarAPerdidos(conCliente(vacio(), "juan", [95]), 1);
    expect(de(e, "juan").chat.at(-1)?.texto).toContain("15% de descuento");
    expect(e.clientes[0].descuento).toBe(15);
  });
});
