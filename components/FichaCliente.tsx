import { useState } from "react";
import { pedir, type Pedido } from "@/lib/comandos";
import { historial } from "@/lib/consultas";
import { diaMes, diasEntre, fechaLarga, pesos } from "@/lib/formato";
import { estadoDe } from "@/lib/lugares";
import { nombreLocal, nombreMedio, trabajoDe } from "@/lib/negocio";
import { erroresDe } from "@/lib/probar-todos";
import type { Cliente, Estado, Lavado, LocalId } from "@/lib/tipos";
import { enlaceChat, normalizarTelefono } from "@/lib/telefono";
import { Campo, Flecha, useCampos } from "./AjustesCampos";
import { Chapa } from "./Chapa";
import type { Hacer, Novedad } from "./tipos-app";
import { RecibePromos } from "./RecibePromos";

/** Los lavados se muestran de a tantos. */
const TANDA = 20;

const ETAPA = { esperando: "En espera", lavando: "Lavando", secado: "Secado", listo: "Sin cobrar", cobrado: "" } as const;
function comoPago(l: Lavado) {
  if (l.cobro) return nombreMedio(l.cobro.medio);
  const etapa = estadoDe(l);
  return l.detailing && etapa === "lavando" ? "En detailing" : ETAPA[etapa];
}

/**
 * Lo que se sabe de una persona: sus autos y lo que se les hizo en el local,
 * con cuánto y cómo pagó. El nombre, el WhatsApp y la nota son de la persona, en los dos locales.
 */
export function FichaCliente(props: {
  estado: Estado;
  local: LocalId;
  hacer: Hacer;
  cliente: Cliente;
  volver: () => void;
}) {
  const { estado, local, hacer, cliente, volver } = props;
  const { valores, errores, setErrores, escribir, vaciar, cambio } = useCampos({ nombre: cliente.nombre ?? "", telefono: cliente.telefono });
  const [auto, setAuto] = useState<string | undefined>(undefined);
  const [cuantos, setCuantos] = useState(TANDA);
  const visitas = historial(estado, local, cliente.id, auto);
  const cambioNombre = cambio("nombre");
  // Escrito de otra forma (con 0 y 15) es el mismo número.
  const cambioTelefono = cambio("telefono") && normalizarTelefono(valores.telefono) !== cliente.telefono;
  // Sin chats en pantalla (S22): se le escribe desde el WhatsApp propio.
  const chat = enlaceChat(cliente.telefono);

  /** Un solo «Guardar cambios»: manda lo que cambió, y nada si algo está mal. */
  const guardar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const nombre = valores.nombre.trim();
    const cambios: [Pedido, Novedad][] = [];
    if (cambioNombre) cambios.push([pedir("nombrarCliente", { clienteId: cliente.id, nombre: valores.nombre }), { texto: nombre ? `Guardado: ${nombre}.` : "Nombre borrado." }]);
    if (cambioTelefono)
      cambios.push([
        pedir("corregirTelefono", { clienteId: cliente.id, telefono: valores.telefono }),
        // Se ve el último aviso: con los dos, dice los dos.
        { texto: `${cambioNombre && nombre ? `Guardado: ${nombre}. ` : ""}WhatsApp corregido: ${normalizarTelefono(valores.telefono) ?? valores.telefono}.` },
      ]);
    if (cambios.length === 0) return;
    const mal = erroresDe(estado, cambios.map(([pedido]) => pedido));
    if (mal) {
      setErrores(mal);
      document.getElementById("ficha-telefono")?.focus();
      return;
    }
    cambios.forEach(([pedido, novedad]) => hacer(pedido, novedad));
    vaciar();
  };

  return (
    <div>
      <button type="button" onClick={volver} aria-label="Volver a Clientes" className="-ml-1 flex min-h-11 items-center gap-1 pr-3 text-tinta-suave hover:text-tinta">
        <Flecha atras />
        Clientes
      </button>

      <div className="mb-5 flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="titulo-pantalla min-w-0 wrap-anywhere">{cliente.nombre ?? cliente.telefono}</h1>
        {chat ? (
          <a href={chat} target="_blank" rel="noopener noreferrer" className="boton boton-secundario">
            Escribir por WhatsApp
          </a>
        ) : null}
      </div>

      <form onSubmit={guardar} noValidate className="grid items-start gap-x-4 gap-y-4 sm:grid-cols-2 @4xl:grid-cols-[1fr_1fr_auto]">
        <Campo id="ficha-nombre" rotulo="Nombre" valor={valores.nombre} alCambiar={escribir("nombre")} max={60} />
        <Campo
          id="ficha-telefono"
          rotulo="WhatsApp"
          valor={valores.telefono}
          alCambiar={(v) => {
            escribir("telefono")(v);
            setErrores({});
          }}
          error={errores.telefono}
          max={24}
          telefono
        />
        {/* A la altura de los campos, debajo de donde van los rótulos. */}
        <div className="@4xl:pt-7.5">
          <RecibePromos cliente={cliente} hacer={hacer} />
        </div>
        <button type="submit" disabled={!cambioNombre && !cambioTelefono} className="boton boton-fuerte col-span-full justify-self-start disabled:opacity-40">
          Guardar cambios
        </button>
      </form>

      {cliente.nota ? <p className="mt-5 wrap-anywhere">Nota fija: {cliente.nota}</p> : null}

      <section aria-labelledby="historial" className="mt-8">
        <h3 id="historial" className="text-lg font-medium" title={`Los de ${nombreLocal(estado, local)}`}>
          Lavados
        </h3>
        {cliente.autos.length > 1 ? (
          <div role="group" aria-label="Qué auto" className="-ml-3 mt-1 flex flex-wrap gap-1">
            {[undefined, ...cliente.autos].map((p) => (
              <button
                key={p ?? "todos"}
                type="button"
                onClick={() => setAuto(p)}
                aria-pressed={auto === p}
                className={`min-h-11 rounded-lg px-3 ${auto === p ? "bg-hundido text-tinta" : "text-tinta-suave hover:text-tinta"}`}
              >
                {p ?? "Todos"}
              </button>
            ))}
          </div>
        ) : null}
        {visitas.length === 0 ? (
          <p className="mt-2 text-tinta-suave">Todavía no tiene lavados.</p>
        ) : (
          <ul className="mt-1 divide-y divide-borde">
            {visitas.slice(0, cuantos).map((l) => (
              // En el celular, dos renglones: el auto, el día y el importe; abajo, el trabajo y cómo pagó.
              <li key={l.id} className="grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-2.5 sm:grid-cols-[3.5rem_auto_minmax(0,1fr)_8rem_6.5rem]">
                <span className="text-tinta-suave tabular-nums max-sm:col-start-2 max-sm:row-start-1" title={fechaLarga(l.entro)}>
                  {diasEntre(l.entro, estado.ahora) === 0 ? "Hoy" : diaMes(l.entro)}
                </span>
                <span className="max-sm:col-start-1 max-sm:row-start-1">
                  <Chapa patente={l.patente} />
                </span>
                <span className="min-w-0 wrap-anywhere max-sm:col-span-2 max-sm:row-start-2">{trabajoDe(estado, l)}</span>
                <span className={`max-sm:col-start-3 max-sm:row-start-2 max-sm:text-right ${l.cobro || l.listo === null ? "text-tinta-suave" : "text-ambar-texto"}`}>{comoPago(l)}</span>
                <span className="text-right font-medium tabular-nums max-sm:col-start-3 max-sm:row-start-1">{pesos(l.importe)}</span>
              </li>
            ))}
          </ul>
        )}
        {visitas.length > cuantos ? (
          <button type="button" onClick={() => setCuantos(cuantos + TANDA)} className="boton boton-secundario mt-4">
            Ver más
          </button>
        ) : null}
      </section>
    </div>
  );
}
