import { useState } from "react";
import { clientesDormidos, ultimosLavados } from "@/lib/consultas";
import { haceCuanto } from "@/lib/formato";
import { nombreLocal } from "@/lib/negocio";
import type { Estado } from "@/lib/tipos";
import { Chapa } from "./Chapa";
import type { Hacer } from "./Demo";
import { Opciones } from "./Opciones";
import { PanelPromo } from "./PanelPromo";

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

  return (
    <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-8 xl:grid-cols-[20rem_minmax(0,1fr)]">
      <PanelPromo estado={estado} hacer={hacer} />
      <section aria-labelledby="clientes">
        <h2 id="clientes" className="text-xl font-medium">Tus clientes</h2>
        <p className="mt-1 mb-3 text-tinta-suave">Se arma sola con cada auto que cargás.</p>
        <Opciones
          nombre="filtro"
          rotulo="Qué clientes ver"
          valor={filtro}
          alCambiar={setFiltro}
          opciones={[
            { valor: "todos", texto: `Todos (${estado.clientes.length})` },
            { valor: "dormidos", texto: `No vienen (${dormidos.length})` },
          ]}
        />
        <ul className="mt-3 divide-y divide-borde border-y border-borde">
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
