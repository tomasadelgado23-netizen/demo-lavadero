import { describe, expect, it } from "vitest";
import { adelantarDias } from "./pruebas/adelantar";
import { delLocal } from "./cambios";
import { aprobarRecordatorio, editarSeguimiento, ritmoDe, seguimientoDe } from "./seguimiento";
import { vacio, conCliente, de, textos } from "./pruebas/seguimiento";

describe("cada cliente con su ritmo (S29)", () => {
  it("el ritmo es el promedio de días entre visitas", () => {
    const e = conCliente(vacio(), "juan", [10, 25, 40]);
    expect(ritmoDe(e, 1, "juan")).toBe(15);
  });

  it("con una sola visita, usa el plazo por defecto del dueño", () => {
    const e = conCliente(vacio(), "juan", [10]);
    expect(ritmoDe(e, 1, "juan")).toBe(delLocal(e, 1).seguimiento.diasPrimeraVez);
  });

  it("la etapa depende de su ritmo, no de 30 días para todos", () => {
    const e = vacio();
    const juan = conCliente(e, "juan", [20, 35, 50]);
    const marta = conCliente(e, "marta", [20, 60, 100]);
    expect(seguimientoDe(juan, 1, "juan")?.etapa).toBe("atrasado");
    expect(seguimientoDe(marta, 1, "marta")?.etapa).toBe("alDia");
    expect(seguimientoDe(conCliente(e, "juan", [35, 50, 65]), 1, "juan")?.etapa).toBe("recontactar");
    expect(seguimientoDe(conCliente(e, "juan", [95, 110]), 1, "juan")?.etapa).toBe("perdido");
  });
});

describe("recordatorio suave", () => {
  // Viene cada 15; hace 10 que no viene. Al pasar 15 días, va 25: se pasó de su ritmo.
  const base = () => conCliente(vacio(), "juan", [10, 25, 40]);

  it("al pasarse de su ritmo le llega, sin descuento y con la baja", () => {
    const e = adelantarDias(base(), 15);
    const ultimo = de(e, "juan").chat.at(-1);
    expect(ultimo?.texto).toContain("¡Hola, Juan! Hace 25 días que no pasás por Lavadero. Traelo cuando quieras: no hace falta turno.");
    expect(ultimo?.texto).toContain("respondé BAJA");
    expect(ultimo?.texto).not.toContain("%");
    expect(e.clientes[0].descuento).toBeNull();
    expect(delLocal(e, 1).contactos).toEqual([{ clienteId: "juan", tipo: "recordatorio", hora: e.ahora }]);
    expect(delLocal(e, 2).contactos).toEqual([]);
  });

  it("uno solo por etapa: al volver a adelantar no se repite", () => {
    const uno = adelantarDias(base(), 15);
    const dos = adelantarDias(uno, 3);
    expect(de(dos, "juan").chat.filter((m) => m.texto.includes("no pasás"))).toHaveLength(1);
  });

  it("si el dueño lo aprueba antes, no sale solo: queda en Notificaciones hasta que lo apruebe", () => {
    const r = editarSeguimiento(base(), 1, { ...textos(base()), automatico: false });
    if (!r.ok) throw new Error("no guardó");
    const e = adelantarDias(r.estado, 15);
    expect(de(e, "juan").chat).toHaveLength(0);
    const [aviso] = de(e, "juan").abiertos;
    expect(aviso.tipo).toBe("recordatorio");
    expect(aviso.texto).toBe("Juan (AB123CD) venía cada 15 días y hace 25 que no viene. ¿Le mandás el recordatorio?");
    const aprobado = aprobarRecordatorio(e, 1, aviso.id);
    expect(de(aprobado, "juan").chat.at(-1)?.texto).toContain("Hace 25 días que no pasás");
    expect(de(aprobado, "juan").abiertos).toHaveLength(0);
  });

  it("usa el texto que escribió el dueño", () => {
    const r = editarSeguimiento(base(), 1, { ...textos(base()), textoRecordatorio: "{saludo} ¿Volvés con el {patente}? Van {dias} días." });
    if (!r.ok) throw new Error("no guardó");
    expect(de(adelantarDias(r.estado, 15), "juan").chat.at(-1)?.texto).toContain("¡Hola, Juan! ¿Volvés con el AB123CD? Van 25 días.");
  });
});
