import type { Cola } from "./cola";
import type { Guardado } from "./sincronizador";

const BASE = "lavadero";
const ALMACEN = "cola";
const CLAVE = "cola";

const esperar = <T>(pedido: IDBRequest<T>) =>
  new Promise<T>((listo, fallo) => {
    pedido.onsuccess = () => listo(pedido.result);
    pedido.onerror = () => fallo(pedido.error);
  });

let abierta: Promise<IDBDatabase> | null = null;
function abrir() {
  abierta ??= new Promise<IDBDatabase>((listo, fallo) => {
    const pedido = indexedDB.open(BASE, 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(ALMACEN);
    pedido.onsuccess = () => listo(pedido.result);
    pedido.onerror = () => fallo(pedido.error);
  });
  return abierta;
}

/**
 * La cola y el último estado del servidor, en IndexedDB: sobreviven a cerrar
 * la pestaña o a que el celular la descargue sin internet (S4).
 */
export const guardadoIndexedDB: Guardado = {
  async leer() {
    const db = await abrir();
    return ((await esperar(db.transaction(ALMACEN).objectStore(ALMACEN).get(CLAVE))) as Cola | undefined) ?? null;
  },
  async guardar(cola: Cola) {
    const db = await abrir();
    await esperar(db.transaction(ALMACEN, "readwrite").objectStore(ALMACEN).put(cola, CLAVE));
  },
  /** Al salir: la cola y el estado del que se fue no quedan en el equipo. */
  async borrar() {
    const db = await abrir();
    await esperar(db.transaction(ALMACEN, "readwrite").objectStore(ALMACEN).delete(CLAVE));
  },
};
