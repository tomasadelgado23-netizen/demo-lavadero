"use client";

import { useState } from "react";
import { cambiar, useEstado } from "@/lib/almacen";
import { sonar } from "@/lib/navegador";
import { NEGOCIO } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { BarraDemo } from "./BarraDemo";
import { PantallaAutos } from "./PantallaAutos";
import { PantallaCaja } from "./PantallaCaja";
import { PantallaClientes } from "./PantallaClientes";
import { Telefono, type Persona } from "./Telefono";

/** Con `persona`, a esa persona le llegó un WhatsApp. Sin ella, es solo una confirmación. */
export type Novedad = { texto: string; persona?: Persona };
/** Cambia el estado y, si a alguien le llegó un WhatsApp, lo hace sonar. */
export type Hacer = (accion: (e: Estado) => Estado, novedad?: Novedad) => void;

type Vista = "autos" | "clientes" | "caja" | "whatsapp";
const VISTAS: { id: Vista; texto: string }[] = [
  { id: "autos", texto: "Autos" },
  { id: "clientes", texto: "Clientes" },
  { id: "caja", texto: "Caja" },
  { id: "whatsapp", texto: "WhatsApp" },
];

export function Demo() {
  const estado = useEstado();
  const [vista, setVista] = useState<Vista>("autos");
  const [persona, setPersona] = useState<Persona>("cliente");
  const [local, setLocal] = useState<LocalId>(1);
  const [novedad, setNovedad] = useState<Novedad | null>(null);

  if (!estado) return <p className="p-6 text-tinta-suave">Preparando la demo…</p>;

  const hacer: Hacer = (accion, nueva) => {
    cambiar(accion);
    setNovedad(nueva ?? null);
    if (nueva?.persona) {
      setPersona(nueva.persona);
      sonar();
    }
  };
  const irA = (v: Vista) => {
    setVista(v);
    setNovedad(null);
  };
  const verChat = (clienteId: string) => {
    hacer((e) => ({ ...e, clienteActivo: clienteId }));
    setPersona("cliente");
    setVista("whatsapp");
  };

  const avisosAbiertos = estado.avisos.filter((a) => !a.resuelto).length;
  // En escritorio el teléfono está siempre: "whatsapp" deja Autos a la izquierda.
  const izquierda = vista === "whatsapp" ? "autos" : vista;

  return (
    <div className="flex h-dvh flex-col">
      <BarraDemo estado={estado} hacer={hacer} alReiniciar={() => irA("autos")} />
      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_27rem] 2xl:grid-cols-[minmax(0,1fr)_31rem]">
        <div className={`min-h-0 flex-1 flex-col ${vista === "whatsapp" ? "hidden lg:flex" : "flex"}`}>
          <header className="flex items-center gap-6 border-b border-borde bg-superficie px-4 py-3 lg:px-8 lg:py-1.5">
            <h1 className="font-cartel text-2xl font-bold">{NEGOCIO}</h1>
            <nav aria-label="Secciones" className="hidden gap-1 lg:flex">
              {VISTAS.filter((v) => v.id !== "whatsapp").map((v) => {
                const actual = v.id === izquierda;
                return (
                  <button
                    key={v.id}
                    type="button"
                    aria-current={actual ? "page" : undefined}
                    onClick={() => irA(v.id)}
                    className={`min-h-11 rounded-md px-4 font-semibold ${actual ? "bg-petroleo text-superficie" : "text-tinta-suave hover:bg-hundido"}`}
                  >
                    {v.texto}
                  </button>
                );
              })}
            </nav>
          </header>
          <main className="min-h-0 flex-1 overflow-y-auto px-4 py-5 lg:px-8 bajita:py-4">
            {izquierda === "clientes" ? (
              <PantallaClientes estado={estado} hacer={hacer} verChat={verChat} />
            ) : izquierda === "caja" ? (
              <PantallaCaja estado={estado} hacer={hacer} />
            ) : (
              <PantallaAutos estado={estado} hacer={hacer} local={local} setLocal={setLocal} />
            )}
          </main>
        </div>

        <aside aria-label="Teléfono de la demo" className={`min-h-0 flex-1 ${vista === "whatsapp" ? "flex" : "hidden lg:flex"}`}>
          <Telefono estado={estado} hacer={hacer} persona={persona} setPersona={setPersona} />
        </aside>
      </div>

      <div role="status" className={vista === "whatsapp" ? "sr-only" : ""}>
        {novedad ? (
          <div key={novedad.texto} className="llega sobre-oscuro flex min-h-14 items-center gap-3 bg-petroleo px-4 py-1.5 text-superficie lg:hidden">
            <span className="flex-1">{novedad.texto}</span>
            {novedad.persona ? (
              <button type="button" onClick={() => irA("whatsapp")} className="min-h-11 px-2 font-semibold text-gamuza">
                Ver WhatsApp
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <nav aria-label="Principal" className="grid grid-cols-4 border-t border-borde bg-superficie pb-[env(safe-area-inset-bottom)] lg:hidden">
        {VISTAS.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-current={vista === v.id ? "page" : undefined}
            onClick={() => irA(v.id)}
            className={`min-h-14 border-t-3 font-semibold ${vista === v.id ? "border-petroleo text-petroleo" : "border-transparent text-tinta-suave"}`}
          >
            {v.texto}
            {v.id === "autos" && avisosAbiertos > 0 ? (
              <span className="ml-1.5 rounded-full bg-gamuza px-2 text-sm text-tinta">
                {avisosAbiertos}
                <span className="sr-only"> avisos</span>
              </span>
            ) : null}
          </button>
        ))}
      </nav>
    </div>
  );
}
