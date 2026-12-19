import { fusionar, type Cola } from "./cola";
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

/** Los ids que pasaron por esta pestaña: si ya no están en su cola, los sacó ella (ver `fusionar`). */
const conocidos = new Set<string>();
const conocer = (c: Cola | null) => c?.pendientes.forEach((p) => conocidos.add(p.comando.id));

/**
 * La cola y el último estado del servidor, en IndexedDB: sobreviven a cerrar
 * la pestaña o a que el celular la descargue sin internet (S4). Cada pestaña
 * escribe leyendo y fusionando en la misma transacción (IndexedDB las hace de
 * a una): lo pendiente de otra pestaña abierta no se pisa.
 */
export const guardadoIndexedDB: Guardado = {
  async leer() {
    const db = await abrir();
    const cola = ((await esperar(db.transaction(ALMACEN).objectStore(ALMACEN).get(CLAVE))) as Cola | undefined) ?? null;
    conocer(cola);
    return cola;
  },
  async guardar(cola: Cola) {
    conocer(cola);
    const db = await abrir();
    await new Promise<void>((listo, fallo) => {
      const tx = db.transaction(ALMACEN, "readwrite");
      const almacen = tx.objectStore(ALMACEN);
      const leida = almacen.get(CLAVE);
      // El `put` va en el mismo evento que la lectura: la transacción sigue activa y nadie escribe en el medio.
      leida.onsuccess = () => void almacen.put(fusionar((leida.result as Cola | undefined) ?? null, cola, conocidos), CLAVE);
      tx.oncomplete = () => listo();
      tx.onerror = () => fallo(tx.error);
      tx.onabort = () => fallo(tx.error ?? new Error("Se canceló la escritura en IndexedDB."));
    });
  },
  /**
   * Al salir: la cola y el estado del que se fue no quedan en el equipo. Los ids
   * conocidos se olvidan solo si se borró: si falló, lo que escriba después esta
   * pestaña no revive lo del que salió (ver `fusionar`).
   */
  async borrar() {
    const db = await abrir();
    await esperar(db.transaction(ALMACEN, "readwrite").objectStore(ALMACEN).delete(CLAVE));
    conocidos.clear();
  },
};
