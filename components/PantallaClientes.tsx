import { useState } from "react";
import { buscarClientes, clientesDormidos, historial, ultimosLavados } from "@/lib/consultas";
import { haceCuanto } from "@/lib/formato";
import { DIAS_DORMIDO, nombreLocal } from "@/lib/negocio";
import type { Estado } from "@/lib/tipos";
import { Chapa } from "./Chapa";
import type { Hacer } from "./Demo";
import { FichaCliente } from "./FichaCliente";
import { PanelPromo } from "./PanelPromo";
import { PanelPromos } from "./PanelPromos";
import { Pestanas } from "./Pestanas";

type Filtro = "todos" | "dormidos" | "promos";

export function PantallaClientes(props: { estado: Estado; hacer: Hacer; verChat: (clienteId: string) => void }) {
  const { estado, hacer, verChat } = props;
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [buscar, setBuscar] = useState("");
  const [fichaId, setFichaId] = useState<string | null>(null);
  const ultimos = ultimosLavados(estado);
  const adentro = new Set(estado.lavados.filter((l) => l.listo === null).map((l) => l.clienteId));
  const dormidos = clientesDormidos(estado).map((d) => d.cliente);
  const orden = (id: string) => (adentro.has(id) ? Infinity : (ultimos.get(id)?.listo ?? 0));
  const lista =
    filtro === "dormidos" ? dormidos : buscarClientes(estado, buscar).toSorted((a, b) => (orden(b.id) > orden(a.id) ? 1 : -1));
  const ficha = fichaId ? estado.clientes.find((c) => c.id === fichaId) : undefined;

  if (ficha) {
    return (
      <div className="mx-auto max-w-4xl">
        <FichaCliente key={ficha.id} estado={estado} hacer={hacer} cliente={ficha} volver={() => setFichaId(null)} verChat={verChat} />
      </div>
    );
  }

  // Dos pestañas, como en Caja: la base entera, y los que no vienen con su promo arriba.
  return (
    <div className="mx-auto max-w-4xl">
      <Pestanas
        rotulo="Clientes"
        activa={filtro}
        alElegir={setFiltro}
        pestanas={[
          { id: "todos", texto: "Tus clientes", cuenta: estado.clientes.length },
          { id: "dormidos", texto: "No vienen", cuenta: dormidos.length },
          { id: "promos", texto: "Promos", cuenta: estado.promos.length },
        ]}
      />
      {filtro === "promos" ? <PanelPromos estado={estado} hacer={hacer} /> : null}
      {filtro === "dormidos" ? <PanelPromo estado={estado} hacer={hacer} /> : null}
      {filtro === "promos" ? null : (
      <section aria-labelledby="clientes" className={filtro === "dormidos" ? "mt-10 bajita:mt-8" : ""}>
        <h2 id="clientes" className="text-xl font-medium">
          {filtro === "dormidos" ? "Los que no vienen" : "Tus clientes"} <span className="text-tinta-suave">({lista.length})</span>
        </h2>
        <p className="mt-1 text-tinta-suave">
          {filtro === "dormidos" ? `El último lavado de cada uno fue hace más de ${DIAS_DORMIDO} días.` : "Se arma sola con cada auto que cargás."}
        </p>
        {filtro === "todos" ? (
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
        ) : null}
        {filtro === "todos" && lista.length === 0 ? <p className="mt-5 text-tinta-suave">Nadie con «{buscar.trim()}». Probá con la patente o el celular.</p> : null}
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
