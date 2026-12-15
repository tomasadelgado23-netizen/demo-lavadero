import { cargarAuto } from "../acciones";
import { estadoDe } from "../lugares";
import type { Estado, Lavado, LocalId } from "../tipos";

let n = 0;
/** Carga un auto nuevo en `local` (S13): el estado, el lavado y si quedó esperando. */
export function carga(e: Estado, local: LocalId, servicio = "tradicional") {
  const k = n++;
  const r = cargarAuto(e, {
    patente: `AC${String(100 + (k % 900)).padStart(3, "0")}DE`, telefono: `35155520${String(k % 100).padStart(2, "0")}`,
    servicio, local, nombre: `Cliente ${k}`,
  });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, l: r.estado.lavados.at(-1) as Lavado, esperando: r.esperando };
}

/** Carga `cuantos` autos seguidos en `local`. */
export const cargaVarios = (e: Estado, local: LocalId, cuantos: number) =>
  Array.from({ length: cuantos }).reduce<{ e: Estado; ids: string[] }>(
    (x) => {
      const r = carga(x.e, local);
      return { e: r.e, ids: [...x.ids, r.l.id] };
    },
    { e, ids: [] },
  );

export const de = (e: Estado, id: string) => e.lavados.find((l) => l.id === id) as Lavado;
export const estados = (e: Estado, ids: string[]) => ids.map((id) => estadoDe(de(e, id)));
