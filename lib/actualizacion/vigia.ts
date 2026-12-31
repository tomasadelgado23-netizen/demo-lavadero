import { decidir, hayNueva, queLaFrena, textoDelFreno, type Situacion } from "./decidir";
import type { Ocupaciones } from "./ocupado";

/** En sessionStorage: las versiones por las que esta pestaña ya se recargó sola. */
const CLAVE = "lavadero:recargada-por";

/**
 * Una recarga sola por versión. Van todas y no solo la última: si el servidor
 * alterna dos versiones, con la última sola se recargaría sin parar. `almacen`
 * es una función porque con el permiso negado hasta nombrar `sessionStorage` tira.
 */
export function crearIntentos(almacen: () => Pick<Storage, "getItem" | "setItem">) {
  const leer = () => {
    const guardado: unknown = JSON.parse(almacen().getItem(CLAVE) ?? "[]");
    return Array.isArray(guardado) ? guardado : [];
  };
  return {
    /** Si no se puede leer, cuenta como hecha: sin freno no se recarga sola. */
    hecha(version: string): boolean {
      try {
        return leer().includes(version);
      } catch {
        return true;
      }
    },
    /** `true` solo si quedó anotada de verdad. */
    anotar(version: string): boolean {
      try {
        almacen().setItem(CLAVE, JSON.stringify([...leer(), version]));
        return leer().includes(version);
      } catch {
        return false;
      }
    },
  };
}

/** Lo que cambia afuera: lo que dijo el servidor y cómo está la conexión. */
export type Entorno = Pick<Situacion, "servidor" | "adentro" | "enLinea" | "sinMandar" | "trabados">;
export type FotoActualizar = { boton: boolean; aviso: string | null };
export const SIN_BOTON: FotoActualizar = { boton: false, aviso: null };

/** Junta todo y actúa según `decidir`. Sin `window`: el reloj, la recarga y lo guardado se los pone `usarActualizacion`. */
export function crearVigia(d: { propia: string | undefined; ahora: () => number; intentos: ReturnType<typeof crearIntentos>; ocupaciones: Ocupaciones; recargar: () => void }) {
  let ultimoToque = d.ahora();
  let desde: number | null = null;
  // Tocaron «Actualizar» y no se pudo: se dice por qué hasta que se pueda.
  let pidio = false;
  let foto = SIN_BOTON;
  const oyentes = new Set<() => void>();

  const mostrar = (nueva: FotoActualizar) => {
    if (nueva.boton === foto.boton && nueva.aviso === foto.aviso) return;
    foto = nueva;
    oyentes.forEach((o) => o());
  };

  function mirar(e: Entorno) {
    const ahora = d.ahora();
    if (!hayNueva({ propia: d.propia, servidor: e.servidor })) desde = null;
    else desde ??= ahora;
    const s: Situacion = {
      ...e,
      ...d.ocupaciones.estado(),
      propia: d.propia,
      quietaMs: ahora - ultimoToque,
      esperaMs: desde === null ? 0 : ahora - desde,
      yaRecargo: desde !== null && e.servidor !== null && d.intentos.hecha(e.servidor),
    };
    let que = decidir(s);
    if (que === "recargar" && e.servidor !== null) {
      // Se anota antes: si la recarga trae otra vez la versión vieja, no se repite.
      if (d.intentos.anotar(e.servidor)) return d.recargar();
      que = decidir({ ...s, yaRecargo: true });
    }
    const freno = queLaFrena(s);
    if (freno === null || que !== "boton") pidio = false;
    mostrar(que === "boton" ? { boton: true, aviso: pidio ? textoDelFreno(freno) : null } : SIN_BOTON);
  }

  return {
    foto: () => foto,
    suscribir(oyente: () => void) {
      oyentes.add(oyente);
      return () => void oyentes.delete(oyente);
    },
    /** Alguien la está usando. */
    tocar() {
      ultimoToque = d.ahora();
    },
    mirar,
    /** «Actualizar»: recarga, salvo que se pierda algo. */
    pedir(e: Entorno) {
      if (queLaFrena({ ...e, ...d.ocupaciones.estado() }) === null) return d.recargar();
      pidio = true;
      mirar(e);
    },
  };
}
