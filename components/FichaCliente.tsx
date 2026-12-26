import { useState } from "react";
import { pedir, probar } from "@/lib/comandos";
import { historial } from "@/lib/consultas";
import { diaCorto, pesos } from "@/lib/formato";
import { nombreLocal, nombreMedio, trabajoDe } from "@/lib/negocio";
import type { Cliente, Estado, Lavado, LocalId } from "@/lib/tipos";
import { enlaceChat, normalizarTelefono } from "@/lib/telefono";
import { Chapa } from "./Chapa";
import { Error } from "./ErrorDeCampo";
import type { Hacer } from "./tipos-app";
import { RecibePromos } from "./RecibePromos";

const comoPago = (l: Lavado) => (l.cobro ? nombreMedio(l.cobro.medio) : l.listo === null ? "Lavando" : "Por cobrar");

const filtro = (elegido: boolean) =>
  `min-h-11 rounded-[10px] px-3 font-medium ring-inset ${elegido ? "bg-hundido ring-2 ring-tinta" : "ring-1 ring-borde hover:bg-hundido"}`;

/**
 * Lo que se sabe de una persona: sus autos y lo que se les hizo en el local,
 * con cuánto y cómo pagó. El nombre, el WhatsApp (se corrige acá: QA final, S8) y la nota son de la persona, en los dos locales.
 */
export function FichaCliente(props: {
  estado: Estado;
  local: LocalId;
  hacer: Hacer;
  cliente: Cliente;
  volver: () => void;
}) {
  const { estado, local, hacer, cliente, volver } = props;
  const [nombre, setNombre] = useState(cliente.nombre ?? "");
  const [telefono, setTelefono] = useState(cliente.telefono);
  const [errorTelefono, setErrorTelefono] = useState<string | undefined>(undefined);
  const [auto, setAuto] = useState<string | undefined>(undefined);
  const visitas = historial(estado, local, cliente.id, auto);
  const cambioNombre = nombre.trim() !== (cliente.nombre ?? "");
  const cambioTelefono = telefono.trim() !== "" && normalizarTelefono(telefono) !== cliente.telefono;
  // Sin chats en pantalla (S22): se le escribe desde el WhatsApp propio. Nunca a un teléfono de ejemplo.
  const chat = enlaceChat(cliente.telefono);

  const guardarNombre = (evento: React.FormEvent) => {
    evento.preventDefault();
    hacer({ tipo: "nombrarCliente", datos: { clienteId: cliente.id, nombre } }, { texto: nombre.trim() ? `Guardado: ${nombre.trim()}.` : "Nombre borrado." });
  };

  const guardarTelefono = (evento: React.FormEvent) => {
    evento.preventDefault();
    if (!cambioTelefono) return;
    const pedido = pedir("corregirTelefono", { clienteId: cliente.id, telefono });
    const r = probar(estado, pedido);
    if (!r.ok) {
      setErrorTelefono(r.errores.telefono);
      document.getElementById("ficha-telefono")?.focus();
      return;
    }
    const nuevo = normalizarTelefono(telefono) ?? telefono;
    setErrorTelefono(undefined);
    setTelefono(nuevo);
    hacer(pedido, { texto: `WhatsApp corregido: ${nuevo}.` });
  };

  return (
    <div>
      <button type="button" onClick={volver} className="min-h-11 font-medium text-tinta-suave underline-offset-4 hover:underline">
        ← Volver a clientes
      </button>

      <div className="mt-2 flex flex-wrap items-start justify-between gap-4 border-b-2 border-tinta pb-5">
        <div className="min-w-0">
          <h2 className="truncate text-2xl font-medium">{cliente.nombre ?? cliente.telefono}</h2>
          <p className="mt-1 text-tinta-suave tabular-nums">
            WhatsApp {cliente.telefono}
            {cliente.sinPromos ? " · No quiere promos" : ""}
          </p>
          {cliente.nota ? <p className="mt-1 font-medium">Nota: {cliente.nota}</p> : null}
        </div>
        {chat ? (
          <a href={chat} target="_blank" rel="noopener noreferrer" className="boton boton-secundario">
            Escribirle por WhatsApp
          </a>
        ) : null}
      </div>

      <form onSubmit={guardarNombre} className="mt-5 flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 sm:max-w-sm">
          <label htmlFor="ficha-nombre" className="mb-1 block text-sm text-tinta-suave">
            Nombre (opcional)
          </label>
          <input
            id="ficha-nombre"
            name="nombre"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej.: Marta Gómez"
            maxLength={60}
            autoComplete="off"
            className="campo"
          />
        </div>
        <button type="submit" disabled={!cambioNombre} className="boton boton-secundario disabled:opacity-40">
          Guardar nombre
        </button>
      </form>

      <form onSubmit={guardarTelefono} noValidate className="mt-4 flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 sm:max-w-sm">
          <label htmlFor="ficha-telefono" className="mb-1 block text-sm text-tinta-suave">
            WhatsApp
          </label>
          <input
            id="ficha-telefono"
            type="tel"
            inputMode="tel"
            value={telefono}
            onChange={(e) => {
              setTelefono(e.target.value);
              setErrorTelefono(undefined);
            }}
            maxLength={24}
            autoComplete="off"
            aria-invalid={Boolean(errorTelefono)}
            aria-describedby="error-ficha-telefono"
            className="campo font-mono tabular-nums"
          />
        </div>
        <button type="submit" disabled={!cambioTelefono} className="boton boton-secundario disabled:opacity-40">
          Guardar WhatsApp
        </button>
        <div className="basis-full empty:hidden">
          <Error id="error-ficha-telefono" texto={errorTelefono} />
        </div>
      </form>

      <RecibePromos cliente={cliente} hacer={hacer} />

      <section aria-labelledby="historial" className="mt-8">
        <h3 id="historial" className="text-xl font-medium">
          Historial en {nombreLocal(estado, local)} <span className="text-tinta-suave">({visitas.length})</span>
        </h3>
        {cliente.autos.length > 1 ? (
          <div role="group" aria-label="Qué auto" className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setAuto(undefined)} className={filtro(auto === undefined)} aria-pressed={auto === undefined}>
              Todos sus autos
            </button>
            {cliente.autos.map((p) => (
              <button key={p} type="button" onClick={() => setAuto(p)} className={filtro(auto === p)} aria-pressed={auto === p}>
                {p}
              </button>
            ))}
          </div>
        ) : null}
        {visitas.length === 0 ? (
          <p className="mt-3 text-tinta-suave">Todavía no tiene lavados.</p>
        ) : (
          <ul className="mt-4 divide-y divide-borde border-y border-borde">
            {visitas.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <Chapa patente={l.patente} />
                <span className="min-w-0 flex-1 basis-48 leading-snug">
                  <span className="block font-medium">{trabajoDe(estado, l)}</span>
                  <span className="text-tinta-suave tabular-nums">
                    {diaCorto(l.entro)} · {nombreLocal(estado, l.local)}
                  </span>
                </span>
                <span className="text-right leading-snug">
                  <span className="block font-medium font-mono tabular-nums">{pesos(l.importe)}</span>
                  <span className={l.cobro || l.listo === null ? "text-tinta-suave" : "text-error"}>{comoPago(l)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
