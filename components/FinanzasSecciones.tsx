import { pesos } from "@/lib/formato";
import type { FilaMonto } from "@/lib/imprimir-finanzas";

export type { FilaMonto };

/** Una lista de montos con su total arriba, dicho una sola vez (S12). */
export function ListaMontos({ titulo, total, detalle, filas }: { titulo: string; total: number; detalle?: string; filas: FilaMonto[] }) {
  return (
    <section aria-label={titulo}>
      <h3 className="mb-1.5 flex justify-between gap-4 text-lg font-semibold" title={detalle}>
        {titulo}
        <span className="tabular-nums">{pesos(total)}</span>
      </h3>
      <dl>
        {filas.map((f) => (
          <div key={f.clave} className="flex justify-between gap-4 py-2" title={f.detalle}>
            <dt className="min-w-0 wrap-break-word text-tinta-suave">{f.texto}</dt>
            <dd className="shrink-0 tabular-nums">{pesos(f.monto)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
