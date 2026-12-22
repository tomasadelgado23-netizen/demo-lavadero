import { describe, expect, it } from "vitest";
import { cargarAuto, cobrar, nombrarCliente } from "./acciones";
import { buscarClientes, clientesDe, historial } from "./consultas";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado } from "./tipos";
import { secarYListo } from "./pruebas/listo";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);
/** Se busca en el Local 1: los clientes de ejemplo con dos autos van a los dos locales. */
const ids = (e: Estado, texto: string) => buscarClientes(e, 1, texto).map((c) => c.id);

/** Un cliente de la semilla con dos autos, del Local 1. */
const conDosAutos = (e: Estado) => clientesDe(e, 1).find((c) => c.autos.length === 2)!;

describe("buscarClientes (S16)", () => {
  it("sin texto trae a todos los del local", () => {
    const e = nuevo();
    expect(buscarClientes(e, 1, "  ")).toEqual(clientesDe(e, 1));
    expect(buscarClientes(e, 2, "  ")).toEqual(clientesDe(e, 2));
    expect(clientesDe(e, 1).length).toBeGreaterThan(0);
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
    const c = clientesDe(e, 1)[7];
    const t = c.telefono;
    expect(ids(e, `0${t.slice(0, 4)} 15 ${t.slice(4)}`)).toEqual([c.id]);
    expect(ids(e, t.slice(-4))).toContain(c.id);
  });

  it("encuentra por nombre, sin importar mayúsculas ni acentos", () => {
    const e = nuevo();
    const c = clientesDe(e, 1).find((x) => x.nombre && /[áéíóú]/i.test(x.nombre)) ?? clientesDe(e, 1)[0];
    const sinAcentos = c.nombre!.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
    expect(ids(e, sinAcentos)).toContain(c.id);
  });

  it("encuentra por el modelo de cualquiera de sus lavados, sin importar mayúsculas ni acentos (S6)", () => {
    const base = { ...nuevo(), clientes: [], lavados: [] };
    const r = cargarAuto(base, { patente: "AB 321 CD", telefono: "3515554321", servicio: "tradicional", local: 1, nombre: "Rita Benítez", modelo: "Citroën C3" });
    if (!r.ok) throw new Error("no cargó");
    const rita = r.estado.lavados[0].clienteId;
    expect(ids(r.estado, "CITROEN")).toEqual([rita]);
    expect(ids(r.estado, "c3")).toEqual([rita]);
    expect(ids(r.estado, "corolla")).toEqual([]);
  });

  it("lo que no coincide con nada no trae a nadie", () => {
    expect(buscarClientes(nuevo(), 1, "zzzz")).toEqual([]);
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
    const r = cargarAuto(nuevo(), { patente: "AA999ZZ", telefono: "3515550000", servicio: "tradicional", local: 1, nombre: "Rita Benítez" });
    if (!r.ok) throw new Error("no cargó");
    const id = r.estado.lavados.at(-1)!.clienteId;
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
    return { e: cobrar(secarYListo(r.estado, lavado.id), lavado.id, "credito"), c, lavado };
  }

  it("trae cada visita del cliente en el local, la última primero, con servicio, adicionales, importe y cómo pagó", () => {
    const { e, c, lavado } = conVisita();
    // Vino también al Local 2: ahora está en los dos, con cada historial por su lado.
    expect(clientesDe(e, 2)).toContainEqual(expect.objectContaining({ id: c.id }));
    const visitas = historial(e, 2, c.id);
    expect(visitas.every((l) => l.clienteId === c.id && l.local === 2)).toBe(true);
    expect(visitas.length).toBe(e.lavados.filter((l) => l.clienteId === c.id && l.local === 2).length);
    expect(historial(e, 1, c.id).length).toBeGreaterThan(0);
    expect(historial(e, 1, c.id).every((l) => l.local === 1)).toBe(true);
    expect(historial(e, 1, c.id).length + visitas.length).toBe(e.lavados.filter((l) => l.clienteId === c.id).length);
    expect(visitas[0]).toMatchObject({ id: lavado.id, servicio: "premium", extras: ["matafuego"], local: 2, cobro: { medio: "credito" } });
    expect(visitas.map((l) => l.entro)).toEqual(visitas.map((l) => l.entro).toSorted((a, b) => b - a));
  });

  it("filtrado por auto, trae solo las de esa patente", () => {
    const { e, c } = conVisita();
    const delSegundo = historial(e, 2, c.id, c.autos[1]);
    expect(delSegundo.length).toBeGreaterThan(0);
    expect(delSegundo.every((l) => l.patente === c.autos[1])).toBe(true);
  });
});
