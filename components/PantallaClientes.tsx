import { useState } from "react";
import { buscarClientes, historial, ultimosLavados } from "@/lib/consultas";
import { haceCuanto } from "@/lib/formato";
import { nombreLocal } from "@/lib/negocio";
import { seguimientos } from "@/lib/seguimiento";
import type { Estado } from "@/lib/tipos";
import { Chapa } from "./Chapa";
import type { Hacer } from "./Demo";
import { FichaCliente } from "./FichaCliente";
import { PanelPromos } from "./PanelPromos";
import { PanelSeguimiento } from "./PanelSeguimiento";
import { Pestanas } from "./Pestanas";

type Filtro = "todos" | "seguimiento" | "promos";

export function PantallaClientes(props: { estado: Estado; hacer: Hacer; verChat: (clienteId: string) => void }) {
  const { estado, hacer, verChat } = props;
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [buscar, setBuscar] = useState("");
  const [fichaId, setFichaId] = useState<string | null>(null);
  const ultimos = ultimosLavados(estado);
  const adentro = new Set(estado.lavados.filter((l) => l.listo === null).map((l) => l.clienteId));
  const atrasados = seguimientos(estado).filter((s) => s.etapa !== "alDia").length;
  const orden = (id: string) => (adentro.has(id) ? Infinity : (ultimos.get(id)?.listo ?? 0));
  const lista = buscarClientes(estado, buscar).toSorted((a, b) => (orden(b.id) > orden(a.id) ? 1 : -1));
  const ficha = fichaId ? estado.clientes.find((c) => c.id === fichaId) : undefined;

  if (ficha) {
    return (
      <div className="mx-auto max-w-4xl">
        <FichaCliente key={ficha.id} estado={estado} hacer={hacer} cliente={ficha} volver={() => setFichaId(null)} verChat={verChat} />
      </div>
    );
  }

  // Tres pestañas: la base entera, el seguimiento de los que no vuelven y las promos.
  return (
    <div className="mx-auto max-w-4xl">
      <Pestanas
        rotulo="Clientes"
        activa={filtro}
        alElegir={setFiltro}
        pestanas={[
          { id: "todos", texto: "Tus clientes", cuenta: estado.clientes.length },
          { id: "seguimiento", texto: "Seguimiento", cuenta: atrasados },
          { id: "promos", texto: "Promos", cuenta: estado.promos.length },
        ]}
      />
      {filtro === "promos" ? <PanelPromos estado={estado} hacer={hacer} /> : null}
      {filtro === "seguimiento" ? <PanelSeguimiento estado={estado} hacer={hacer} verFicha={setFichaId} /> : null}
      {filtro !== "todos" ? null : (
      <section aria-labelledby="clientes">
        <h2 id="clientes" className="text-xl font-medium">
          Tus clientes <span className="text-tinta-suave">({lista.length})</span>
        </h2>
        <p className="mt-1 text-tinta-suave">Se arma sola con cada auto que cargás.</p>
        <div className="mt-4 md:max-w-md">
          <label htmlFor="buscar-cliente" className="sr-only">
            Buscar cliente
          </label>
          <input
            id="buscar-cliente"
            type="search"
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            placeholder="Buscar por patente, teléfono o nombre"
            autoComplete="off"
            spellCheck={false}
            className="campo"
          />
        </div>
        {lista.length === 0 ? <p className="mt-5 text-tinta-suave">Nadie con «{buscar.trim()}». Probá con la patente o el celular.</p> : null}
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
                          ? `Vino ${haceCuanto(ultimo.listo, estado.ahora)}, ${nombreLocal(ultimo.local)}`
                          : "Sin lavados"}
                      {c.sinPromos ? ". No quiere promos" : ""}
                    </span>
                    {c.nota ? <span className="block truncate text-sm font-medium">Nota: {c.nota}</span> : null}
                    <span className="mt-2 flex flex-col gap-1.5">
                      {c.autos.map((p) => {
                        const visitas = historial(estado, c.id, p);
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
