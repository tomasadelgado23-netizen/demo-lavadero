import { describe, expect, it } from "vitest";
import { cargarAuto, cobrar, marcarListo, nombrarCliente } from "./acciones";
import { buscarClientes, historial } from "./consultas";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado } from "./tipos";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);
const ids = (e: Estado, texto: string) => buscarClientes(e, texto).map((c) => c.id);

/** Un cliente de la semilla con dos autos. */
const conDosAutos = (e: Estado) => e.clientes.find((c) => c.autos.length === 2)!;

describe("buscarClientes (S16)", () => {
  it("sin texto trae a todos", () => {
    const e = nuevo();
    expect(buscarClientes(e, "  ")).toHaveLength(e.clientes.length);
  });

  it("encuentra por patente, entera o un pedazo, como la escriba el encargado", () => {
    const e = nuevo();
    const c = conDosAutos(e);
    const segunda = c.autos[1];
    expect(ids(e, segunda.toLowerCase())).toEqual([c.id]);
    expect(ids(e, `${segunda.slice(0, 2)} ${segunda.slice(2, 5)}`)).toContain(c.id);
  });

  it("encuentra por teléfono, entero con 0 y 15, o los últimos números", () => {
    const e = nuevo();
    const c = e.clientes[7];
    const t = c.telefono;
    expect(ids(e, `0${t.slice(0, 4)} 15 ${t.slice(4)}`)).toEqual([c.id]);
    expect(ids(e, t.slice(-4))).toContain(c.id);
  });

  it("encuentra por nombre, sin importar mayúsculas ni acentos", () => {
    const e = nuevo();
    const c = e.clientes.find((x) => x.nombre && /[áéíóú]/i.test(x.nombre)) ?? e.clientes[0];
    const sinAcentos = c.nombre!.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
    expect(ids(e, sinAcentos)).toContain(c.id);
  });

  it("lo que no coincide con nada no trae a nadie", () => {
    expect(buscarClientes(nuevo(), "zzzz")).toEqual([]);
  });
});

describe("cliente con varios autos (S17, bug QA 5)", () => {
  it("otro auto con el mismo WhatsApp se suma al mismo cliente, sin crear otra fila", () => {
    const e = nuevo();
    const c = e.clientes[3];
    const r = cargarAuto(e, { patente: "AA 999 ZZ", telefono: c.telefono, servicio: "tradicional", local: 1 });
    if (!r.ok) throw new Error("no cargó");
    expect(r.estado.clientes).toHaveLength(e.clientes.length);
    expect(r.estado.clientes.find((x) => x.id === c.id)?.autos).toEqual([...c.autos, "AA999ZZ"]);
  });

  it("el nombre se escribe y se puede borrar", () => {
    const r = cargarAuto(nuevo(), { patente: "AA999ZZ", telefono: "3515550000", servicio: "tradicional", local: 1 });
    if (!r.ok) throw new Error("no cargó");
    const id = r.estado.clienteActivo!;
    const nombrado = nombrarCliente(r.estado, id, "  Marta Gómez  ");
    expect(nombrado.clientes.find((c) => c.id === id)?.nombre).toBe("Marta Gómez");
    expect(nombrarCliente(nombrado, id, "   ").clientes.find((c) => c.id === id)?.nombre).toBeNull();
  });
});

describe("historial (S18)", () => {
  function conVisita() {
    const e = nuevo();
    const c = conDosAutos(e);
    const r = cargarAuto(e, { patente: c.autos[1], telefono: c.telefono, servicio: "premium", local: 2, extras: ["matafuego"] });
    if (!r.ok) throw new Error("no cargó");
    const lavado = r.estado.lavados.at(-1) as Lavado;
    return { e: cobrar(marcarListo(r.estado, lavado.id, "ejemplo"), lavado.id, "bancor"), c, lavado };
  }

  it("trae cada visita del cliente, la última primero, con servicio, adicionales, importe y cómo pagó", () => {
    const { e, c, lavado } = conVisita();
    const visitas = historial(e, c.id);
    expect(visitas.every((l) => l.clienteId === c.id)).toBe(true);
    expect(visitas.length).toBe(e.lavados.filter((l) => l.clienteId === c.id).length);
    expect(visitas[0]).toMatchObject({ id: lavado.id, servicio: "premium", extras: ["matafuego"], local: 2, cobro: { medio: "bancor" } });
    expect(visitas.map((l) => l.entro)).toEqual(visitas.map((l) => l.entro).toSorted((a, b) => b - a));
  });

  it("filtrado por auto, trae solo las de esa patente", () => {
    const { e, c } = conVisita();
    const delSegundo = historial(e, c.id, c.autos[1]);
    expect(delSegundo.length).toBeGreaterThan(0);
    expect(delSegundo.every((l) => l.patente === c.autos[1])).toBe(true);
  });
});
