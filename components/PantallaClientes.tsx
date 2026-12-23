import { useState } from "react";
import { buscarClientes, clientesDe, historial, ultimosLavados } from "@/lib/consultas";
import { haceCuanto } from "@/lib/formato";
import { nombreLocal } from "@/lib/negocio";
import { pasadosDeRitmo } from "@/lib/seguimiento";
import type { Estado, LocalId } from "@/lib/tipos";
import { Chapa } from "./Chapa";
import type { Hacer } from "./tipos-app";
import { FichaCliente } from "./FichaCliente";
import { PanelPromos } from "./PanelPromos";
import { PanelSeguimiento } from "./PanelSeguimiento";
import { Pestanas } from "./Pestanas";

type Filtro = "todos" | "seguimiento" | "promos";

/** Los clientes del local: los que lavaron ahí o le escribieron a su WhatsApp. El que fue a los dos está en los dos. */
export function PantallaClientes(props: { estado: Estado; local: LocalId; hacer: Hacer }) {
  const { estado, local, hacer } = props;
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [buscar, setBuscar] = useState("");
  const [fichaId, setFichaId] = useState<string | null>(null);
  const ultimos = ultimosLavados(estado, local);
  const adentro = new Set(estado.lavados.filter((l) => l.listo === null && l.local === local).map((l) => l.clienteId));
  const atrasados = pasadosDeRitmo(estado, local).length;
  const orden = (id: string) => (adentro.has(id) ? Infinity : (ultimos.get(id)?.listo ?? 0));
  const todos = clientesDe(estado, local);
  const lista = buscarClientes(estado, local, buscar).toSorted((a, b) => (orden(b.id) > orden(a.id) ? 1 : -1));
  const ficha = fichaId ? estado.clientes.find((c) => c.id === fichaId) : undefined;

  if (ficha) {
    return (
      <div className="arranque max-w-4xl">
        <FichaCliente key={ficha.id} estado={estado} local={local} hacer={hacer} cliente={ficha} volver={() => setFichaId(null)} />
      </div>
    );
  }

  // Tres pestañas: la base entera, el seguimiento de los que no vuelven y las promos.
  return (
    <div className="arranque max-w-4xl">
      <Pestanas
        rotulo="Clientes"
        activa={filtro}
        alElegir={setFiltro}
        pestanas={[
          { id: "todos", texto: "Tus clientes", cuenta: todos.length },
          { id: "seguimiento", texto: "Seguimiento", cuenta: atrasados },
          { id: "promos", texto: "Promos", cuenta: estado.locales[local].promos.length },
        ]}
      />
      {filtro === "promos" ? <PanelPromos estado={estado} local={local} hacer={hacer} /> : null}
      {filtro === "seguimiento" ? <PanelSeguimiento estado={estado} local={local} hacer={hacer} verFicha={setFichaId} /> : null}
      {filtro !== "todos" ? null : (
      <section aria-labelledby="clientes">
        {/* La pestaña activa ya dice «Tus clientes» y cuántos: el título queda para el lector de pantalla. */}
        <h2 id="clientes" className="sr-only">
          Tus clientes ({lista.length})
        </h2>
        <p className="text-tinta-suave">Los de {nombreLocal(estado, local)}. Se arma sola con cada auto que cargás.</p>
        <div className="mt-4 md:max-w-md">
          <label htmlFor="buscar-cliente" className="sr-only">
            Buscar cliente
          </label>
          <input
            id="buscar-cliente"
            type="search"
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            placeholder="Buscar por patente, modelo, teléfono o nombre"
            autoComplete="off"
            spellCheck={false}
            className="campo"
          />
        </div>
        {todos.length === 0 ? (
          <p className="mt-5 text-tinta-suave">Todavía no hay clientes en {nombreLocal(estado, local)}. Se suman solos con el primer auto que cargues.</p>
        ) : lista.length === 0 ? (
          <p className="mt-5 text-tinta-suave">Nadie con «{buscar.trim()}». Probá con la patente o el celular.</p>
        ) : null}
        <ul className="mt-5 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde">
          {lista.map((c) => {
            const ultimo = ultimos.get(c.id);
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setFichaId(c.id)}
                  className="flex w-full items-start gap-4 py-3 text-left hover:bg-hundido"
                >
                  <span className="min-w-0 flex-1 leading-snug">
                    <span className="block truncate font-medium">
                      {c.nombre ?? c.telefono}
                      {c.nombre ? <span className="font-normal text-tinta-suave tabular-nums"> · {c.telefono}</span> : null}
                    </span>
                    <span className="text-tinta-suave">
                      {adentro.has(c.id)
                        ? "Lavando ahora"
                        : ultimo?.listo
                          ? `Vino ${haceCuanto(ultimo.listo, estado.ahora)}`
                          : "Sin lavados"}
                      {c.sinPromos ? ". No quiere promos" : ""}
                    </span>
                    {c.nota ? <span className="block truncate text-sm font-medium">Nota: {c.nota}</span> : null}
                    <span className="mt-2 flex flex-col gap-1.5">
                      {c.autos.map((p) => {
                        const visitas = historial(estado, local, c.id, p);
                        return (
                          <span key={p} className="flex flex-wrap items-center gap-x-3">
                            <Chapa patente={p} />
                            <span className="text-sm text-tinta-suave">
                              {visitas.length === 0 ? "Todavía sin lavados" : visitas.length === 1 ? "1 lavado" : `${visitas.length} lavados`}
                            </span>
                          </span>
                        );
                      })}
                    </span>
                  </span>
                  <span className="shrink-0 pt-0.5 pr-1 text-sm font-medium text-tinta-suave">Ver ficha</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      )}
    </div>
  );
}
