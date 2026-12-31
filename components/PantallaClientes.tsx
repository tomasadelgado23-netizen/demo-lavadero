import { useState } from "react";
import { buscarClientes, clientesALaVista, ultimosLavados } from "@/lib/consultas";
import { haceCuanto } from "@/lib/formato";
import type { Estado, LocalId } from "@/lib/tipos";
import { Flecha } from "./AjustesCampos";
import { Chapa } from "./Chapa";
import type { Hacer } from "./tipos-app";
import { FichaCliente } from "./FichaCliente";
import { PanelPromos } from "./PanelPromos";
import { PanelSeguimiento } from "./PanelSeguimiento";
import { Pestanas } from "./Pestanas";

type Filtro = "todos" | "seguimiento" | "promos";

/** Los clientes se muestran de a tantos. */
const TANDA = 50;

/** Con más autos, los demás se cuentan («+1») y todos se ven en su ficha: así cada cliente ocupa un renglón. */
export const PATENTES_A_LA_VISTA = 2;
/** Las primeras; la que se está buscando, siempre. */
export function patentesALaVista(autos: string[], buscar: string): string[] {
  const buscada = buscar.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const coincide = (p: string) => buscada !== "" && p.includes(buscada);
  return autos.toSorted((a, b) => Number(coincide(b)) - Number(coincide(a))).slice(0, PATENTES_A_LA_VISTA);
}

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Los clientes del local: los que lavaron ahí o le escribieron a su WhatsApp. El que fue a los dos está en los dos, igual que el importado que todavía no vino. */
export function PantallaClientes(props: { estado: Estado; local: LocalId; hacer: Hacer }) {
  const { estado, local, hacer } = props;
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [buscar, setBuscar] = useState("");
  const [cuantos, setCuantos] = useState(TANDA);
  const [fichaId, setFichaId] = useState<string | null>(null);
  const ultimos = ultimosLavados(estado, local);
  const adentro = new Set(estado.lavados.filter((l) => l.listo === null && l.local === local).map((l) => l.clienteId));
  const orden = (id: string) => (adentro.has(id) ? Infinity : (ultimos.get(id)?.listo ?? 0));
  const hayClientes = clientesALaVista(estado, local).length > 0;
  const lista = buscarClientes(estado, local, buscar).toSorted((a, b) => (orden(b.id) > orden(a.id) ? 1 : -1));
  const ficha = fichaId ? estado.clientes.find((c) => c.id === fichaId) : undefined;

  if (ficha) {
    return (
      <div className="arranque mx-auto max-w-[90rem]">
        <FichaCliente key={ficha.id} estado={estado} local={local} hacer={hacer} cliente={ficha} volver={() => setFichaId(null)} />
      </div>
    );
  }

  const cuandoVino = (id: string) => {
    const ultimo = ultimos.get(id);
    return adentro.has(id) ? "En el local" : ultimo?.listo ? mayuscula(haceCuanto(ultimo.listo, estado.ahora)) : "Sin lavados";
  };

  return (
    <div className="arranque mx-auto max-w-[90rem]">
      <div className="lg:flex lg:items-baseline lg:gap-5">
        <h1 className="titulo-pantalla max-lg:mb-2">Clientes</h1>
        <Pestanas
          rotulo="Clientes"
          activa={filtro}
          alElegir={setFiltro}
          pestanas={[
            { id: "todos", texto: "Todos" },
            { id: "seguimiento", texto: "Seguimiento" },
            { id: "promos", texto: "Promos" },
          ]}
        />
      </div>
      {filtro === "promos" ? <PanelPromos estado={estado} local={local} hacer={hacer} /> : null}
      {filtro === "seguimiento" ? <PanelSeguimiento estado={estado} local={local} hacer={hacer} verFicha={setFichaId} /> : null}
      {filtro === "todos" && !hayClientes ? <p className="text-tinta-suave">Todavía no hay clientes. Se suman al cargar un vehículo.</p> : null}
      {filtro === "todos" && hayClientes ? (
        <>
          <label htmlFor="buscar-cliente" className="sr-only">
            Buscar cliente
          </label>
          <input
            id="buscar-cliente"
            type="search"
            value={buscar}
            onChange={(e) => {
              setBuscar(e.target.value);
              setCuantos(TANDA);
            }}
            placeholder="Nombre, patente o teléfono"
            title="También busca por el modelo del auto"
            autoComplete="off"
            spellCheck={false}
            className="campo"
          />
          {lista.length === 0 ? <p className="mt-5 text-tinta-suave wrap-anywhere">Nadie con «{buscar.trim()}».</p> : null}
          <ul className="mt-2">
            {lista.slice(0, cuantos).map((c) => (
              <li key={c.id}>
                {/* En el celular: nombre y cuándo vino; abajo, el teléfono y después las patentes. */}
                <button
                  type="button"
                  onClick={() => setFichaId(c.id)}
                  className="-mx-3 grid min-h-15 w-[calc(100%+1.5rem)] grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 gap-y-1.5 rounded-[10px] px-3 py-2.5 text-left hover:bg-superficie @4xl:grid-cols-[minmax(0,1fr)_8rem_17rem_8rem_auto] @4xl:gap-x-5"
                >
                  <span className={`min-w-0 truncate font-medium ${c.nombre ? "" : "tabular-nums @4xl:col-span-2"}`}>{c.nombre ?? c.telefono}</span>
                  {c.nombre ? <span className="text-tinta-suave tabular-nums @max-4xl:order-4 @max-4xl:col-span-3">{c.telefono}</span> : null}
                  <span className="flex flex-wrap items-center gap-2 @max-4xl:order-5 @max-4xl:col-span-3">
                    {patentesALaVista(c.autos, buscar).map((p) => (
                      <Chapa key={p} patente={p} />
                    ))}
                    {c.autos.length > PATENTES_A_LA_VISTA ? (
                      <span className="text-tinta-suave" title={c.autos.join(", ")}>
                        +{c.autos.length - PATENTES_A_LA_VISTA}<span className="sr-only"> autos más</span>
                      </span>
                    ) : null}
                    {c.autos.length === 0 && c.modelo ? <span className="text-tinta-suave">{c.modelo}</span> : null}
                  </span>
                  <span className="text-tinta-suave @max-4xl:order-2">{cuandoVino(c.id)}</span>
                  <span className="@max-4xl:order-3">
                    <Flecha />
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {lista.length > cuantos ? (
            <button type="button" onClick={() => setCuantos(cuantos + TANDA)} className="boton boton-secundario mt-4">
              Ver más
            </button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
