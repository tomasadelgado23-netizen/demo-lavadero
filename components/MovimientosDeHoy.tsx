import { useState } from "react";
import { cuentasPorFiltro, filtrarMovimientos, movimientosDeHoy, porCobrarDe, sinCobrar, type FiltroMovimientos } from "@/lib/consultas";
import { cuentasDe } from "@/lib/cuentas";
import { pesos } from "@/lib/formato";
import { trabajoDe } from "@/lib/negocio";
import type { Estado, Gasto, LocalId, Rol } from "@/lib/tipos";
import type { Hacer } from "./tipos-app";
import { FilaGasto } from "./FilaGasto";
import { FilaCobro, FilaPendiente } from "./FilasCaja";
import { useCobro } from "./usarCobro";

const FILTROS: { id: FiltroMovimientos; texto: string }[] = [
  { id: "todo", texto: "Todo" },
  { id: "cobros", texto: "Cobros" },
  { id: "gastos", texto: "Gastos" },
  { id: "efectivo", texto: "Efectivo" },
];
const VACIO: Record<FiltroMovimientos, string> = {
  todo: "Todavía no hay cobros ni gastos hoy.",
  cobros: "Todavía no se cobró nada hoy.",
  gastos: "Todavía no hay gastos hoy.",
  efectivo: "Hoy no se movió efectivo.",
};
const GRUPO = "flex flex-wrap items-baseline gap-x-2 px-4 pt-3.5 pb-1.5 text-xs font-semibold tracking-[0.04em] text-tinta-tenue uppercase lg:px-5";
const autos = (n: number) => (n === 1 ? "1 auto" : `${n} autos`);

/**
 * Todo lo de hoy en una lista (S23): arriba lo que falta cobrar (también de otros
 * días), el más viejo primero, con «Cobrar»; abajo los cobros y los gastos juntos, el último arriba.
 * En la computadora la lista se desplaza por dentro, sin barra a la vista (S22).
 */
export function MovimientosDeHoy(props: { estado: Estado; local: LocalId; rol: Rol; hacer: Hacer; editar: (g: Gasto) => void; escritorio: boolean }) {
  const { estado, local, rol, hacer, editar, escritorio } = props;
  const [filtro, setFiltro] = useState<FiltroMovimientos>("todo");
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const cobro = useCobro(hacer, true);
  const todos = movimientosDeHoy(estado, local);
  const cuentas = cuentasPorFiltro(todos);
  const movs = filtrarMovimientos(todos, filtro);
  const pendientes = filtro === "todo" || filtro === "cobros" ? sinCobrar(estado, local) : [];
  const { total } = porCobrarDe(estado, local);

  const anular = (g: Gasto) => {
    hacer({ tipo: "anularGasto", datos: { gastoId: g.id } }, { texto: `Gasto anulado: ${g.concepto}, ${pesos(g.monto)}.` });
    setConfirmando(null);
  };
  const noAnular = (id: string) => {
    setConfirmando(null);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-anular="${id}"]`)?.focus());
  };

  return (
    <section aria-labelledby="movimientos" className="flex flex-col rounded-2xl bg-lateral shadow-[0_0_0_1px_var(--borde)] lg:min-h-37 lg:flex-1">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-borde py-2 pr-2.5 pl-4 max-lg:py-2.5 lg:pl-5">
        <h3 id="movimientos" className="font-titulo text-[1.0625rem] font-semibold">Movimientos de hoy</h3>
        <div role="group" aria-label="Qué movimientos ver" className="flex rounded-[10px] bg-lateral p-1 ring-1 ring-borde ring-inset max-lg:w-full lg:ml-auto">
          {FILTROS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filtro === f.id}
              onClick={() => setFiltro(f.id)}
              className="flex min-h-10 items-center justify-center gap-1 rounded-md px-2.5 text-sm font-medium whitespace-nowrap text-tinta-suave aria-pressed:bg-hundido aria-pressed:text-tinta aria-pressed:shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] max-lg:flex-1 max-lg:px-1 lg:min-h-8"
            >
              {f.texto}
              <span className="font-mono text-xs text-tinta-tenue tabular-nums">{cuentas[f.id]}</span>
            </button>
          ))}
        </div>
      </header>
      <div className={`pt-1 pb-2 ${escritorio ? "sin-barra min-h-0 flex-1 overflow-y-auto" : ""}`}>
        {pendientes.length > 0 ? (
          <>
            <p className={GRUPO}>
              Falta cobrar{" "}
              <span className="font-mono font-normal tracking-normal normal-case tabular-nums">
                {autos(pendientes.length)} · {pesos(total)} · por hora de listo
              </span>
            </p>
            <ul aria-label="Falta cobrar" className="[&>li:first-child>div]:border-t-0">
              {pendientes.map((l) => (
                <FilaPendiente key={l.id} lavado={l} ahora={estado.ahora} trabajo={trabajoDe(estado, l)} abierta={cobro.abierta === l.id}
                  alAbrir={(ev) => cobro.abrir(ev, l.id)} alCerrar={cobro.cerrar} alCobrar={(ev, m, c) => cobro.cobrarUno(ev, l, m, c)} cuentas={cuentasDe(estado)} />
              ))}
            </ul>
          </>
        ) : null}
        {movs.length > 0 ? (
          <>
            <p className={GRUPO}>{filtro === "efectivo" ? "Lo que entró y salió de la caja" : "Hoy, el último arriba"}</p>
            <ul aria-label="Movimientos" className="[&>li:first-child]:border-t-0">
              {movs.map((m) =>
                m.tipo === "cobro" ? (
                  <FilaCobro key={m.id} mov={m} trabajo={trabajoDe(estado, m.lavado)}
                    deshacer={() => hacer({ tipo: "deshacerCobro", datos: { lavadoId: m.id } }, { texto: `${m.lavado.patente}: cobro deshecho, vuelve a Falta cobrar.` })} />
                ) : (
                  <FilaGasto key={m.id} mov={m} corregible={!m.conjunto || rol === "dueno"} confirmando={confirmando === m.id} editar={() => editar(m.gasto)}
                    preguntar={() => setConfirmando(m.id)} anular={() => anular(m.gasto)} noAnular={() => noAnular(m.id)} />
                ),
              )}
            </ul>
          </>
        ) : null}
        {movs.length === 0 && pendientes.length === 0 ? <p className="px-4 py-4 text-tinta-suave lg:px-5">{VACIO[filtro]}</p> : null}
      </div>
    </section>
  );
}
