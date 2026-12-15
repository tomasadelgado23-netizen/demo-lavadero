import { cierreDelDia, resumenDelDia } from "@/lib/consultas";
import { DIA, diaSemana, fechaLarga, hora, pesos } from "@/lib/formato";
import { nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";

const TARJETA = "rounded-2xl bg-superficie px-5 py-4 ring-1 ring-borde ring-inset sm:px-6 sm:py-5 bajita:py-4";
const CIFRA = "font-mono text-[1.5rem] leading-9 font-medium tabular-nums sm:text-[2rem] sm:leading-11";

/** Lo que hay que mirar al final del día en el local. Todo sale de los lavados, cobros y gastos cargados. */
export function CierreDelDia({ estado, local }: { estado: Estado; local: LocalId }) {
  const resumen = delLocal(resumenDelDia(estado).locales, local);
  const cierre = delLocal(cierreDelDia(estado).locales, local);
  const contra = `el ${diaSemana(estado.ahora - 7 * DIA)} pasado`;
  const fecha = fechaLarga(estado.ahora);
  const [dia, ...resto] = fecha.split(" de ");

  return (
    <>
      <div>
        <h2 className="text-[1.75rem] leading-tight font-normal first-letter:uppercase sm:text-[2.25rem] bajita:text-3xl">
          {dia} <span className="text-serie-2">de {resto.join(" de ")}</span>
        </h2>
        <p className="mt-1 text-tinta-suave">
          {nombreLocal(local)}, hasta las <span className="font-mono tabular-nums">{hora(estado.ahora)}</span>, contra {contra} a la misma hora
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className={`${TARJETA} flex-[1.4_1_16rem]`}>
          <p className="text-sm text-tinta-suave">Efectivo en caja</p>
          <p className={CIFRA}>{pesos(cierre.enCaja)}</p>
          <p className="font-mono text-xs text-tinta-tenue tabular-nums">
            {pesos(cierre.porMedio.efectivo)} cobrado menos {pesos(cierre.gastosEfectivo)} de gastos en efectivo
          </p>
        </div>
        <div className={`${TARJETA} flex-[1_1_9rem]`}>
          <p className="text-sm text-tinta-suave">Facturado</p>
          <p className={CIFRA}>{pesos(resumen.total)}</p>
          <Cambio diferencia={porcentaje(resumen.total, resumen.totalAntes)} contra={contra} />
          {/* Lo lavado: lo cobrado (los ingresos de Finanzas) más lo que falta cobrar. */}
          <p className="font-mono text-xs text-tinta-tenue tabular-nums">
            {pesos(cierre.cobrado)} cobrado{cierre.porCobrar > 0 ? ` + ${pesos(cierre.porCobrar)} por cobrar` : ""}
          </p>
        </div>
        <div className={`${TARJETA} flex-[1_1_7rem]`}>
          <p className="text-sm text-tinta-suave">Autos lavados</p>
          <p className={CIFRA}>{resumen.autos}</p>
          <Cambio diferencia={resumen.autos - resumen.autosAntes} contra={contra} autos />
        </div>
      </div>
    </>
  );
}

const delLocal = <T extends { local: LocalId }>(lista: T[], local: LocalId): T => lista.find((x) => x.local === local) ?? lista[0];

const porcentaje = (hoy: number, antes: number) => (antes === 0 ? null : Math.round(((hoy - antes) / antes) * 100));

function Cambio({ diferencia, contra, autos = false }: { diferencia: number | null; contra: string; autos?: boolean }) {
  if (diferencia === null) return <p className="font-mono text-xs text-tinta-tenue">Sin datos de {contra}</p>;
  const texto =
    diferencia === 0
      ? `Igual que ${contra}`
      : autos
        ? `${Math.abs(diferencia)} ${diferencia > 0 ? "más" : "menos"}`
        : `${diferencia > 0 ? "+" : "−"}${Math.abs(diferencia)}%`;
  const color = diferencia > 0 ? "text-listo" : diferencia < 0 ? "text-error" : "text-tinta-tenue";
  return (
    <p className="font-mono text-xs tabular-nums">
      <span className={color}>{texto}</span>
      {diferencia === 0 ? null : <span className="text-tinta-tenue"> {autos ? "que" : "vs"} {contra}</span>}
    </p>
  );
}

/** Lo cobrado hoy en el local por medio, el más grande primero, y el total: lo que falta cobrar no es plata que entró (S6). */
export function CobradoPorMedio({ estado, local }: { estado: Estado; local: LocalId }) {
  const cierre = delLocal(cierreDelDia(estado).locales, local);
  const medios = cierre.medios.map(({ id: m, nombre }) => ({ m, nombre, monto: cierre.porMedio[m] })).toSorted((a, b) => b.monto - a.monto);
  const tope = Math.max(1, medios[0]?.monto ?? 0);

  return (
    <section aria-labelledby="por-medio" className="flex flex-col gap-3.5 rounded-2xl bg-superficie px-6 py-5 ring-1 ring-borde ring-inset">
      <h2 id="por-medio" className="font-medium">Cobrado por medio</h2>
      {medios.map(({ m, nombre, monto }, i) => (
        <div key={m}>
          <p className="mb-1.5 flex justify-between text-sm">
            <span className="text-tinta-suave">{nombre}</span>
            <span className="font-mono tabular-nums">{pesos(monto)}</span>
          </p>
          <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-hundido">
            <div
              className={`h-full rounded-full ${i === 0 ? "bg-tinta" : "bg-serie-2"}`}
              style={{ width: `${(monto / tope) * 100}%` }}
            />
          </div>
        </div>
      ))}
      <p className="mt-auto flex justify-between border-t border-borde pt-3 text-sm font-medium">
        <span>Total cobrado</span>
        <span className="font-mono tabular-nums">{pesos(cierre.cobrado)}</span>
      </p>
    </section>
  );
}
