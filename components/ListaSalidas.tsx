import { useState } from "react";
import type { EstadoLavado } from "@/lib/lugares";
import { buscarAdentro, porSalida } from "@/lib/salida";
import type { Estado, LocalId } from "@/lib/tipos";
import { TARJETA } from "./Carril";
import { SalidaDelAuto } from "./Semaforo";
import { ChapaYModelo } from "./Chapa";

const ETAPA: Partial<Record<EstadoLavado, string>> = { esperando: "Esperando", lavando: "Lavando", secado: "Secado" };

/**
 * «Por salida» (reunión 16/12, S5): los autos que siguen adentro, del que se
 * retira antes al que más tarde, con su modelo. Los que no dijeron hora van al
 * final, por llegada; cada uno con su semáforo (hora de salida, S2). Se busca
 * por patente o por modelo (S6).
 */
export function ListaSalidas({ estado, local }: { estado: Estado; local: LocalId }) {
  const [buscar, setBuscar] = useState("");
  const encontrados = new Set(buscarAdentro(estado, local, buscar).map((l) => l.id));
  const lista = porSalida(estado, local).filter((x) => encontrados.has(x.lavado.id));

  return (
    <section aria-labelledby="titulo-salidas" className="flex flex-col rounded-2xl bg-lateral shadow-[0_0_0_1px_var(--borde)]">
      <header className="flex min-h-12 flex-wrap items-center gap-2 rounded-t-2xl border-b border-borde bg-lateral px-3.5 py-2 lg:sticky lg:-top-7 lg:z-10 bajita:-top-5">
        <h3 id="titulo-salidas" className="font-titulo text-[1.0625rem] font-semibold">Por hora de salida</h3>
        <span className="text-xs text-tinta-tenue">el que se retira antes arriba; sin hora, al final</span>
        <label htmlFor="buscar-adentro" className="sr-only">Buscar por patente o modelo</label>
        <input
          id="buscar-adentro"
          type="search"
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
          placeholder="Patente o modelo"
          autoComplete="off"
          className="campo ml-auto min-h-10! w-48 max-sm:w-full"
        />
      </header>
      <div className="p-2.5">
        {lista.length === 0 ? (
          <p className="px-1 py-1.5 text-tinta-suave">
            {buscar.trim() ? `Ningún auto adentro con «${buscar.trim()}».` : "No hay autos adentro."}
          </p>
        ) : (
          <ul aria-labelledby="titulo-salidas" className="grid gap-2">
            {lista.map(({ lavado, etapa }) => (
              <li key={lavado.id} className={TARJETA}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <ChapaYModelo patente={lavado.patente} modelo={lavado.modelo} />
                  <span className="ml-auto flex flex-wrap items-center gap-2 text-sm text-tinta-suave tabular-nums">
                    {lavado.salida === undefined && !lavado.esperaEnLocal ? "sin hora de salida" : <SalidaDelAuto lavado={lavado} estado={estado} />}
                    <span>{ETAPA[etapa]}</span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
