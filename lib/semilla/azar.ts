import type { ExtraId, MedioId, ServicioId } from "../tipos";

/** Azar repetible: la misma semilla da siempre los mismos datos. */
export function crearAzar(semilla: number) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function elegirServicio(azar: number): ServicioId {
  if (azar < 0.55) return "tradicional";
  if (azar < 0.7) return "intermedio";
  return azar < 0.92 ? "premium" : "superPremium";
}

export function elegirMedio(azar: number): MedioId {
  if (azar < 0.37) return "efectivo";
  if (azar < 0.67) return "transferencia";
  return azar < 0.87 ? "debito" : "credito";
}

export function elegirExtras(azar: number): ExtraId[] {
  if (azar < 0.08) return ["matafuego"];
  if (azar < 0.12) return ["motor"];
  return azar < 0.14 ? ["chasis"] : [];
}
