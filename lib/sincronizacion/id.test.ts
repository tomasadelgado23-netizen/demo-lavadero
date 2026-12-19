import { describe, expect, it } from "vitest";

import { horaDePared } from "./reloj";
import { nuevoId } from "./id";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("nuevoId", () => {
  it("usa crypto.randomUUID cuando está (contexto seguro)", () => {
    expect(nuevoId({ randomUUID: () => "11111111-1111-4111-8111-111111111111", getRandomValues: (a: Uint8Array<ArrayBuffer>) => a })).toBe("11111111-1111-4111-8111-111111111111");
  });

  it("sin randomUUID (http en la red del local) arma un UUID v4 con getRandomValues", () => {
    const sinUUID = { getRandomValues: (a: Uint8Array<ArrayBuffer>) => crypto.getRandomValues(a) };
    const ids = new Set(Array.from({ length: 200 }, () => nuevoId(sinUUID)));
    expect(ids.size).toBe(200);
    for (const id of ids) expect(id).toMatch(UUID);
  });
});

describe("horaDePared", () => {
  it("la hora de Córdoba (UTC-3) guardada como si fuera UTC, como el reloj del estado", () => {
    expect(horaDePared(new Date("2026-12-10T15:30:45.123Z"))).toBe(Date.UTC(2026, 11, 10, 12, 30, 45, 123));
    expect(horaDePared(new Date("2026-12-11T01:00:00Z"))).toBe(Date.UTC(2026, 11, 10, 22, 0, 0));
  });
});
