import { delLocal, pasarUnMinuto } from "../cambios";
import { estadoDe, hacerLugar, lugaresOcupados } from "../lugares";
import type { Estado, Lavado } from "../tipos";

/**
 * «Ya se termina» (S13): el auto sigue en Lavando, pero libera su lugar y entra
 * el que espera hace más en ese local. Después se toca «Listo», como siempre.
 */
export function yaSeTermina(e: Estado, lavadoId: string): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado || estadoDe(lavado) !== "lavando") return e;
  const x = pasarUnMinuto(e);
  const marcado = { ...x, lavados: x.lavados.map((l) => (l.id === lavadoId ? { ...l, termina: x.ahora } : l)) };
  return hacerLugar(marcado, lavado.local);
}

/**
 * «Deshacer» justo después: vuelve a ocupar su lugar. Si con eso sobran autos,
 * el último que entró por haber esperado vuelve a esperar, primero en la fila.
 */
export function deshacerYaSeTermina(e: Estado, lavadoId: string): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado || estadoDe(lavado) !== "terminando") return e;
  const sinMarca = (l: Lavado): Lavado => {
    const vuelve = { ...l };
    delete vuelve.termina;
    return vuelve;
  };
  const vuelto = { ...e, lavados: e.lavados.map((l) => (l.id === lavadoId ? sinMarca(l) : l)) };
  const sobran = lugaresOcupados(vuelto, lavado.local) - delLocal(vuelto, lavado.local).lugares;
  const aEsperar = new Set(
    vuelto.lavados
      .filter((l) => l.local === lavado.local && estadoDe(l) === "lavando" && l.empezo !== undefined)
      .sort((a, b) => (b.empezo ?? 0) - (a.empezo ?? 0) || b.entro - a.entro)
      .slice(0, Math.max(0, sobran))
      .map((l) => l.id),
  );
  if (aEsperar.size === 0) return vuelto;
  return {
    ...vuelto,
    lavados: vuelto.lavados.map((l) => {
      if (!aEsperar.has(l.id)) return l;
      const espera: Lavado = { ...l, esperando: true };
      delete espera.empezo;
      return espera;
    }),
  };
}
