/** Lo de `crypto` que hace falta para armar un id. */
type Azar = { getRandomValues(bytes: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer>; randomUUID?: () => string };

/**
 * El id de un comando (un UUID v4). `crypto.randomUUID` existe solo en un
 * contexto seguro (https o localhost): abierta por http desde otro equipo de
 * la red del local no está, y se arma con `getRandomValues`, que sí.
 */
export function nuevoId(azar: Azar = globalThis.crypto): string {
  if (typeof azar.randomUUID === "function") return azar.randomUUID();
  const b = azar.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
