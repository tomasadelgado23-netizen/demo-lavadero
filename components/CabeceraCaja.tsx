import { cierreDelDia, estadoDeLaCaja } from "@/lib/consultas";
import { cajaDelLocal } from "@/lib/consultas/movimientos";
import { pesos } from "@/lib/formato";
import type { Estado, LocalId } from "@/lib/tipos";

/** Arriba de Caja: «Imprimir caja» abre la impresión del navegador con la hoja del día (S9). */
export const CabeceraCaja = ({ cargarGasto }: { cargarGasto: () => void }) => (
  <header className="flex flex-wrap items-center gap-2">
    <h2 className="titulo-pantalla mr-auto">Caja</h2>
    <button type="button" onClick={() => window.print()} className="boton px-3 whitespace-nowrap text-tinta-suave hover:bg-hundido hover:text-tinta">
      Imprimir caja
    </button>
    <button type="button" onClick={cargarGasto} aria-haspopup="dialog" className="boton boton-fuerte whitespace-nowrap max-sm:px-3.5">
      Cargar gasto
    </button>
  </header>
);

/**
 * El efectivo en caja, lo primero que se lee (S9), con cómo está el conteo si hay
 * algo que decir. Al lado, lo cobrado y lo gastado; el detalle, en los títulos.
 */
export function EfectivoEnCaja({ estado, local, contar }: { estado: Estado; local: LocalId; contar: () => void }) {
  const c = cajaDelLocal(estado, local);
  const b = estadoDeLaCaja(estado, local);
  const { conjuntos } = cierreDelDia(estado);
  const medios = c.medios
    .filter((m) => c.porMedio[m.id] > 0)
    .map((m) => {
      const cuentas = m.id === "transferencia" ? c.porCuenta.filter((x) => x.monto > 0).map((x) => `${x.cuenta} ${pesos(x.monto)}`) : [];
      return `${m.nombre} ${pesos(c.porMedio[m.id])}${cuentas.length ? ` (${cuentas.join(", ")})` : ""}`;
    });
  const gastos = [
    `En efectivo ${pesos(c.gastosEfectivo)}, sin efectivo ${pesos(c.sinEfectivo)}.`,
    `Del día ${pesos(c.porTipo.diario)}, costos fijos ${pesos(c.porTipo.fijo)}.`,
    ...(conjuntos ? [`Aparte, de los dos locales ${pesos(conjuntos)}.`] : []),
  ].join(" ");
  const color = !b.alerta ? "text-tinta-suave" : b.estado === "sobran" || b.estado === "faltan" ? "text-error" : "text-ambar-texto";
  return (
    <section aria-label="Efectivo en caja" className="flex flex-wrap items-end gap-x-7 gap-y-4">
      <div>
        <p className="text-tinta-suave" title="Lo cobrado en efectivo menos los gastos en efectivo, sin el fondo para dar cambio.">Efectivo en caja</p>
        <p className="flex flex-wrap items-baseline gap-x-4">
          <span className="text-[2.5rem] leading-tight font-semibold tracking-tight tabular-nums lg:text-[3.25rem]">{pesos(b.enCaja)}</span>
          {b.texto ? (
            <span className={`font-medium tabular-nums ${color}`} title={b.estado === "recontar" ? "Se cobró o se gastó en efectivo después de contar." : undefined}>
              {b.texto}
            </span>
          ) : null}
        </p>
      </div>
      {b.boton ? (
        <button type="button" onClick={contar} aria-haspopup="dialog" className="boton boton-secundario whitespace-nowrap">
          {b.boton}
        </button>
      ) : null}
      <dl className="flex gap-10 max-lg:w-full lg:ml-auto">
        <div title={medios.join(", ") || undefined}>
          <dt className="text-tinta-suave">Cobrado</dt>
          <dd className="text-[1.375rem] font-medium tabular-nums">{pesos(c.cobrado)}</dd>
        </div>
        <div title={gastos}>
          <dt className="text-tinta-suave">Gastos</dt>
          <dd className="text-[1.375rem] font-medium tabular-nums">{pesos(c.gastos)}</dd>
        </div>
      </dl>
    </section>
  );
}
