import { useEffect } from "react";
import { cajaDelLocal, cifrasDeCaja, estadoDeLaCaja } from "@/lib/consultas";
import { pesos } from "@/lib/formato";
import type { Estado, LocalId } from "@/lib/tipos";
import { ContarCaja } from "./ContarCaja";
import type { Hacer } from "./tipos-app";

const COLUMNA = "grid min-w-0 content-start gap-2 px-5 pt-3.5 pb-3 max-lg:px-3.5 max-lg:py-3 bajita:pt-2.5 bajita:pb-2";
const Linea = ({ texto, monto, fuerte = false, sub = false }: { texto: string; monto: string; fuerte?: boolean; sub?: boolean }) => (
  <div className={`flex justify-between gap-3 ${fuerte ? "mt-1 border-t border-borde pt-1.5 font-medium" : ""} ${sub ? "pl-3 text-[0.8125rem]" : ""}`}>
    <dt className={fuerte ? "" : sub ? "text-tinta-tenue" : "text-tinta-suave"}>{texto}</dt>
    <dd className="font-mono tabular-nums">{monto}</dd>
  </div>
);

/**
 * El efectivo en caja, en una barra fija abajo (S23). Cerrada, una línea: cuánto
 * hay y cómo está el conteo, en palabras. «Contar la caja» la abre hacia arriba
 * en el mismo lugar: contar, de dónde sale el efectivo y lo que no pasa por la
 * caja. Esc la cierra.
 */
export function BarraCaja(props: { estado: Estado; local: LocalId; hacer: Hacer; abierta: boolean; alternar: (abrir: boolean) => void }) {
  const { estado, local, hacer, abierta, alternar } = props;
  const c = cajaDelLocal(estado, local);
  const b = estadoDeLaCaja(estado, local);

  useEffect(() => {
    if (!abierta) return;
    const alTeclear = (e: KeyboardEvent) => {
      // Con la hoja de gasto abierta, Esc es de la hoja.
      if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
      alternar(false);
      requestAnimationFrame(() => document.getElementById("boton-caja")?.focus());
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [abierta, alternar]);

  const { conjuntos } = cifrasDeCaja(estado, local);
  const otros = c.medios.filter((m) => m.id !== "efectivo");
  return (
    <section aria-labelledby="titulo-caja" className="flex shrink-0 flex-col-reverse rounded-2xl lg:min-h-0 lg:shrink bg-superficie shadow-[0_0_0_1px_var(--borde)] max-lg:rounded-xl">
      <div className="flex min-h-14 shrink-0 items-center gap-4 py-1.5 pr-2 pl-5 max-lg:min-h-13 max-lg:gap-2.5 max-lg:pl-3.5">
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 max-lg:gap-x-1.5">
          <span id="titulo-caja" className="font-semibold max-lg:text-[0.8125rem] max-lg:font-medium max-lg:text-tinta-suave">Efectivo en caja</span>
          <span className="font-mono text-xl leading-tight font-medium tabular-nums max-lg:order-3 max-lg:basis-full max-lg:text-[1.0625rem]">{pesos(b.enCaja)}</span>
          <span className={`text-sm whitespace-nowrap max-lg:text-[0.8125rem] ${b.alerta ? "font-medium text-error" : b.estado === "coincide" ? "text-listo" : "text-tinta-suave"}`}>
            <span aria-hidden>· </span>
            {b.texto}
          </span>
        </p>
        {b.boton || abierta ? (
          <button
            id="boton-caja"
            type="button"
            onClick={() => alternar(!abierta)}
            aria-expanded={abierta}
            aria-controls="caja-detalle"
            className={`boton ml-auto min-h-11 shrink-0 px-3.5 text-sm lg:min-h-10 ${abierta ? "text-tinta-suave shadow-[inset_0_0_0_1px_var(--borde)] hover:bg-hundido" : "boton-secundario"}`}
          >
            {abierta ? "Cerrar" : b.boton}
          </button>
        ) : null}
      </div>
      {abierta ? (
        <div id="caja-detalle" className="sin-barra grid border-b border-borde lg:min-h-0 lg:overflow-y-auto max-lg:max-h-[min(22.5rem,55dvh)] max-lg:overflow-y-auto max-lg:[&>*+*]:border-t max-lg:[&>*+*]:border-borde lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)] lg:[&>*+*]:shadow-[inset_1px_0_0_var(--borde)]">
          <div className={COLUMNA}>
            <ContarCaja estado={estado} local={local} hacer={hacer} enCaja={c.enCaja} arqueo={c.arqueo} />
          </div>
          <div className={COLUMNA}>
            <p className="text-sm font-medium text-tinta-suave">De dónde sale</p>
            <dl className="grid gap-0.5 text-sm">
              <Linea texto="Efectivo cobrado" monto={pesos(c.porMedio.efectivo)} />
              <Linea texto="Gastos en efectivo" monto={c.gastosEfectivo ? `−${pesos(c.gastosEfectivo)}` : pesos(0)} />
              <Linea texto="Tiene que haber" monto={pesos(c.enCaja)} fuerte />
            </dl>
            <p className="text-xs text-tinta-tenue">Sin el fondo para dar cambio.</p>
          </div>
          <div className={COLUMNA}>
            <p className="text-sm font-medium text-tinta-suave">Sin efectivo · no pasa por la caja</p>
            <dl className="grid gap-0.5 text-sm">
              {otros.map((m) => (
                <div key={m.id} className="contents">
                  <Linea texto={m.nombre} monto={pesos(c.porMedio[m.id])} />
                  {/* Por cuenta, para controlar cada una con el banco (S7). */}
                  {m.id === "transferencia" ? c.porCuenta.map((x) => <Linea key={x.cuenta} texto={x.cuenta} monto={pesos(x.monto)} sub />) : null}
                </div>
              ))}
              {c.sinEfectivo ? <Linea texto="Gastos sin efectivo" monto={`−${pesos(c.sinEfectivo)}`} /> : null}
              {conjuntos ? <Linea texto="Gastos de los dos locales" monto={`−${pesos(conjuntos)}`} /> : null}
            </dl>
          </div>
        </div>
      ) : null}
    </section>
  );
}
