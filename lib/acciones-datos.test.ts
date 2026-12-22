import { describe, expect, it } from "vitest";
import { chatDe, clientesConTelefono } from "./consultas";
import { nuevo, DATOS, cargar, recontactado } from "./pruebas/acciones";
import { secarYListo } from "./pruebas/listo";

describe("servicios y adicionales (S5)", () => {
  it("el importe suma el servicio y cada adicional, y el aviso los nombra", () => {
    const { e, lavado } = cargar(nuevo(), { ...DATOS, servicio: "premium", extras: ["motor", "matafuego"] });
    expect(lavado).toMatchObject({ servicio: "premium", extras: ["motor", "matafuego"], importe: 98000 });
    const texto = chatDe(secarYListo(e, lavado.id), 2, lavado.clienteId).at(-1)?.texto ?? "";
    expect(texto).toContain("Premium + motor + recarga de matafuego: $98.000");
  });

  it("sin adicionales, el importe es el del servicio", () => {
    expect(cargar(nuevo()).lavado).toMatchObject({ extras: [], importe: 30000 });
  });

  it("el descuento prometido se aplica al total, adicionales incluidos", () => {
    const vuelve = cargar(recontactado(), { ...DATOS, servicio: "premium", extras: ["motor"] });
    expect(vuelve.lavado.importe).toBe(66300);
  });
});

describe("buscar por teléfono (S6)", () => {
  it("encuentra al cliente aunque el teléfono se escriba distinto", () => {
    const base = nuevo();
    const cliente = base.clientes[3];
    const escrito = `0${cliente.telefono.slice(0, 4)} 15 ${cliente.telefono.slice(4)}`;
    expect(clientesConTelefono(base, escrito).map((c) => c.id)).toEqual([cliente.id]);
  });

  it("no encuentra nada con un teléfono nuevo o incompleto", () => {
    expect(clientesConTelefono(nuevo(), "351 999 0000")).toEqual([]);
    expect(clientesConTelefono(nuevo(), "351")).toEqual([]);
  });
});

describe("notas del cliente (S7)", () => {
  it("guarda la nota sin espacios de más", () => {
    const { e, lavado } = cargar(nuevo(), { ...DATOS, nota: "  sin siliconas  " });
    expect(e.clientes.find((c) => c.id === lavado.clienteId)?.nota).toBe("sin siliconas");
  });

  it("la próxima visita conserva la nota si no se toca, y la borra si se vacía", () => {
    const uno = cargar(nuevo(), { ...DATOS, nota: "no tocar baúl" });
    const dos = cargar(secarYListo(uno.e, uno.lavado.id));
    expect(dos.e.clientes.find((c) => c.id === dos.lavado.clienteId)?.nota).toBe("no tocar baúl");
    const tres = cargar(secarYListo(dos.e, dos.lavado.id), { ...DATOS, nota: " " });
    expect(tres.e.clientes.find((c) => c.id === tres.lavado.clienteId)?.nota).toBeNull();
  });

  it("un cliente nuevo sin nota queda sin nota", () => {
    const { e, lavado } = cargar(nuevo());
    expect(e.clientes.find((c) => c.id === lavado.clienteId)?.nota).toBeNull();
  });
});
