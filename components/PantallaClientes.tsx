import { useState } from "react";
import { clientesDormidos, ultimosLavados } from "@/lib/consultas";
import { haceCuanto } from "@/lib/formato";
import { DIAS_DORMIDO, nombreLocal } from "@/lib/negocio";
import type { Estado } from "@/lib/tipos";
import { Chapa } from "./Chapa";
import type { Hacer } from "./Demo";
import { PanelPromo } from "./PanelPromo";
import { Pestanas } from "./Pestanas";

type Filtro = "todos" | "dormidos";

export function PantallaClientes(props: { estado: Estado; hacer: Hacer; verChat: (clienteId: string) => void }) {
  const { estado, hacer, verChat } = props;
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const ultimos = ultimosLavados(estado);
  const adentro = new Set(estado.lavados.filter((l) => l.listo === null).map((l) => l.clienteId));
  const dormidos = clientesDormidos(estado).map((d) => d.cliente);
  const orden = (id: string) => (adentro.has(id) ? Infinity : (ultimos.get(id)?.listo ?? 0));
  const lista =
    filtro === "dormidos" ? dormidos : estado.clientes.toSorted((a, b) => (orden(b.id) > orden(a.id) ? 1 : -1));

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
        ]}
      />
      {filtro === "dormidos" ? <PanelPromo estado={estado} hacer={hacer} /> : null}
      <section aria-labelledby="clientes" className={filtro === "dormidos" ? "mt-10 bajita:mt-8" : ""}>
        <h2 id="clientes" className="text-xl font-medium">
          {filtro === "dormidos" ? "Los que no vienen" : "Tus clientes"} <span className="text-tinta-suave">({lista.length})</span>
        </h2>
        <p className="mt-1 text-tinta-suave">
          {filtro === "dormidos" ? `El último lavado de cada uno fue hace más de ${DIAS_DORMIDO} días.` : "Se arma sola con cada auto que cargás."}
        </p>
        <ul className="mt-5 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde">
          {lista.map((c) => {
            const ultimo = ultimos.get(c.id);
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => verChat(c.id)}
                  className="flex w-full items-center gap-4 py-3 text-left hover:bg-hundido"
                >
                  <span className="flex shrink-0 flex-col gap-1">
                    {c.autos.map((p) => (
                      <Chapa key={p} patente={p} />
                    ))}
                  </span>
                  <span className="min-w-0 flex-1 leading-snug">
                    <span className="block truncate font-medium">{c.nombre ?? c.telefono}</span>
                    <span className="text-tinta-suave">
                      {adentro.has(c.id)
                        ? "Lavando ahora"
                        : ultimo?.listo
                          ? `Vino ${haceCuanto(ultimo.listo, estado.ahora)}, ${nombreLocal(ultimo.local)}`
                          : "Sin lavados"}
                      {c.sinPromos ? ". No quiere promos" : ""}
                    </span>
                    {c.nota ? <span className="block truncate text-sm font-medium">Nota: {c.nota}</span> : null}
                  </span>
                  <span className="shrink-0 pr-1 text-sm font-medium text-tinta-suave">Ver chat</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
