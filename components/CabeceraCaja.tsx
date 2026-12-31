import { cierreDelDia, estadoDeLaCaja } from "@/lib/consultas";
import { cajaDelLocal } from "@/lib/consultas/movimientos";
import { SIN_CUENTA } from "@/lib/cuentas";
import { pesos } from "@/lib/formato";
import type { Estado, LocalId } from "@/lib/tipos";
import { ListaMontos, type FilaMonto } from "./FinanzasSecciones";
import { IconoFlecha } from "./Iconos";

/** Arriba de Caja: «Imprimir caja» abre la impresión del navegador con la hoja del día (S9). */
export const CabeceraCaja = ({ cargarGasto, pagarSueldo }: { cargarGasto: () => void; pagarSueldo: () => void }) => (
  <header className="flex flex-wrap items-center gap-2">
    <h1 className="titulo-pantalla mr-auto">Caja</h1>
    <button type="button" onClick={() => window.print()} className="boton px-3 whitespace-nowrap text-tinta-suave hover:bg-hundido hover:text-tinta">
      Imprimir caja
    </button>
    <button type="button" onClick={cargarGasto} aria-haspopup="dialog" className="boton boton-fuerte whitespace-nowrap max-sm:px-3.5">
      Cargar gasto
    </button>
    <button type="button" onClick={pagarSueldo} aria-haspopup="dialog" className="boton boton-secundario whitespace-nowrap max-sm:px-3.5">
      Pagar sueldo
    </button>
  </header>
);

/**
 * El efectivo en caja, lo primero que se lee (S9), con cómo está el conteo si hay
 * algo que decir. Al lado, lo cobrado (se toca para verlo por medio y por cuenta), lo gastado y los sueldos.
 */
export function EfectivoEnCaja({ estado, local, contar, verCobrado }: { estado: Estado; local: LocalId; contar: () => void; verCobrado: () => void }) {
  const c = cajaDelLocal(estado, local);
  const b = estadoDeLaCaja(estado, local);
  const { conjuntos } = cierreDelDia(estado);
  const gastos = [
    `En efectivo ${pesos(c.gastosEfectivo)}, sin efectivo ${pesos(c.sinEfectivo)}.`,
    `Del día ${pesos(c.porTipo.diario)}, costos fijos ${pesos(c.porTipo.fijo)}.`,
    ...(conjuntos ? [`Aparte, de los dos locales ${pesos(conjuntos)}.`] : []),
  ].join(" ");
  const color = !b.alerta ? "text-tinta-suave" : b.estado === "sobran" || b.estado === "faltan" ? "text-error" : "text-ambar-texto";
  return (
    <section aria-label="Efectivo en caja" className="flex flex-wrap items-end gap-x-7 gap-y-4">
      <div>
        <p className="text-tinta-suave" title="Lo cobrado en efectivo menos los gastos y los sueldos en efectivo, sin el fondo para dar cambio.">Efectivo en caja</p>
        <p className="flex flex-wrap items-baseline gap-x-4">
          <span className="text-[2.5rem] leading-tight font-semibold tracking-tight tabular-nums lg:text-[3.25rem]">{pesos(b.enCaja)}</span>
          {b.texto ? (
            <span className={`font-medium tabular-nums ${color}`} title={b.estado === "recontar" ? "Cambió el efectivo después de contar." : undefined}>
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
      <dl className="flex flex-wrap gap-x-10 gap-y-2 max-lg:w-full max-lg:gap-x-6 lg:ml-auto">
        <div>
          <dt className="text-tinta-suave">Cobrado</dt>
          <dd className="text-[1.375rem] font-medium tabular-nums">
            {c.cobrado > 0 ? (
              <button type="button" onClick={verCobrado} aria-haspopup="dialog" title="Cuánto entró por cada medio" className="-my-1.5 flex min-h-11 items-center gap-1 hover:text-tinta-hover">
                {pesos(c.cobrado)}
                <IconoFlecha />
              </button>
            ) : (
              pesos(c.cobrado)
            )}
          </dd>
        </div>
        <div title={gastos}>
          <dt className="text-tinta-suave">Gastos</dt>
          <dd className="text-[1.375rem] font-medium tabular-nums">{pesos(c.gastos)}</dd>
        </div>
        <div title={`En efectivo ${pesos(c.sueldosEfectivo)}, por transferencia ${pesos(c.sueldos - c.sueldosEfectivo)}.`}>
          <dt className="text-tinta-suave">Sueldos</dt>
          <dd className="text-[1.375rem] font-medium tabular-nums">{pesos(c.sueldos)}</dd>
        </div>
      </dl>
    </section>
  );
}

/** Lo cobrado hoy, por medio y con cada cuenta de transferencia aparte: para controlar la caja también desde el celular. */
export function CobradoPorMedio({ estado, local }: { estado: Estado; local: LocalId }) {
  const c = cajaDelLocal(estado, local);
  const filas: FilaMonto[] = c.medios
    .flatMap((m): FilaMonto[] =>
      m.id === "transferencia"
        ? c.porCuenta.map((x) => ({ clave: x.cuenta, texto: x.cuenta === SIN_CUENTA ? `${m.nombre} sin cuenta` : `${m.nombre} a ${x.cuenta}`, monto: x.monto }))
        : [{ clave: m.id, texto: m.nombre, monto: c.porMedio[m.id] }],
    )
    .filter((f) => f.monto > 0);
  return (
    <div className="barra-con-mouse min-h-0 flex-1 overflow-y-auto px-7 py-4 max-lg:px-4">
      <ListaMontos titulo="Total" total={c.cobrado} filas={filas} />
    </div>
  );
}
