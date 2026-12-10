"use client";

import { useState } from "react";
import { cambiar, useEstado } from "@/lib/almacen";
import { sonar } from "@/lib/navegador";
import { NEGOCIO } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { BarraDemo } from "./BarraDemo";
import { DE_UN_LOCAL, Lateral, type Seccion } from "./Lateral";
import { PantallaAvisos } from "./Avisos";
import { PantallaCaja } from "./PantallaCaja";
import { PantallaCargar } from "./PantallaCargar";
import { PantallaClientes } from "./PantallaClientes";
import { PantallaLavando } from "./PantallaLavando";
import { Telefono, type Persona } from "./Telefono";

/** Con `persona`, a esa persona le llegó un WhatsApp. Sin ella, es solo una confirmación. */
export type Novedad = { texto: string; persona?: Persona };
/** Cambia el estado y, si a alguien le llegó un WhatsApp, lo hace sonar. */
export type Hacer = (accion: (e: Estado) => Estado, novedad?: Novedad) => void;

type Vista = Seccion | "whatsapp";
/** Abajo, en el celular. Los textos van cortos: son seis en 360 px. */
const VISTAS: { id: Vista; texto: string }[] = [
  { id: "cargar", texto: "Cargar" },
  { id: "lavando", texto: "Lavando" },
  { id: "avisos", texto: "Avisos" },
  { id: "clientes", texto: "Clientes" },
  { id: "caja", texto: "Caja" },
  { id: "whatsapp", texto: "WhatsApp" },
];

export function Demo() {
  const estado = useEstado();
  const [vista, setVista] = useState<Vista>("cargar");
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
  // En escritorio el teléfono está siempre: "whatsapp" deja «Cargar auto» a la izquierda.
  const izquierda: Seccion = vista === "whatsapp" ? "cargar" : vista;

  // Tocar un local en la barra no saca de Cargar ni de Lavando; desde otra sección, va a Lavando.
  const verLocal = (l: LocalId) => {
    setLocal(l);
    irA(DE_UN_LOCAL.includes(izquierda) ? izquierda : "lavando");
  };

  return (
    <div className="flex h-dvh flex-col">
      <BarraDemo estado={estado} hacer={hacer} alReiniciar={() => irA("cargar")} />
      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)_23rem] 2xl:grid-cols-[15rem_minmax(0,1fr)_29rem]">
        <Lateral estado={estado} seccion={izquierda} irA={irA} local={local} verLocal={verLocal} />
        <div className={`min-h-0 flex-1 flex-col ${vista === "whatsapp" ? "hidden lg:flex" : "flex"}`}>
          <header className="border-b border-borde bg-lateral px-4 py-3 lg:hidden">
            <h1 className="flex items-center gap-2.5 text-[1.0625rem] font-medium">
              <span aria-hidden className="flex size-5.5 items-center justify-center rounded-md bg-tinta">
                <span className="h-1 w-2.5 rounded-full bg-ambar" />
              </span>
              {NEGOCIO}
            </h1>
          </header>
          {/* Con la `key`, cambiar de sección arranca arriba de todo. */}
          <main key={izquierda} className="relative min-h-0 flex-1 overflow-y-auto px-4 py-5 lg:px-8 lg:py-8 bajita:py-4">
            {izquierda === "clientes" ? (
              <PantallaClientes estado={estado} hacer={hacer} verChat={verChat} />
            ) : izquierda === "caja" ? (
              <PantallaCaja estado={estado} hacer={hacer} />
            ) : izquierda === "avisos" ? (
              <PantallaAvisos estado={estado} hacer={hacer} />
            ) : izquierda === "lavando" ? (
              <PantallaLavando estado={estado} hacer={hacer} local={local} setLocal={setLocal} irACargar={() => irA("cargar")} />
            ) : (
              <PantallaCargar estado={estado} hacer={hacer} local={local} setLocal={setLocal} alCargar={() => setVista("lavando")} />
            )}
          </main>
        </div>

        <aside aria-label="Teléfono de la demo" className={`min-h-0 flex-1 ${vista === "whatsapp" ? "flex" : "hidden lg:flex"}`}>
          <Telefono estado={estado} hacer={hacer} persona={persona} setPersona={setPersona} />
        </aside>
      </div>

      <div role="status" className={vista === "whatsapp" ? "sr-only" : ""}>
        {novedad ? (
          <div key={novedad.texto} className="llega flex min-h-14 items-center gap-3 border-t border-borde bg-hundido px-4 py-1.5 lg:hidden">
            <span className="flex-1">{novedad.texto}</span>
            {novedad.persona ? (
              <button type="button" onClick={() => irA("whatsapp")} className="min-h-11 px-2 text-ambar">
                Ver WhatsApp
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <nav aria-label="Principal" className="grid grid-cols-6 border-t border-borde bg-lateral pb-[env(safe-area-inset-bottom)] lg:hidden">
        {VISTAS.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-current={vista === v.id ? "page" : undefined}
            onClick={() => irA(v.id)}
            className={`relative min-h-14 min-w-0 border-t-2 text-xs ${vista === v.id ? "border-ambar text-tinta" : "border-transparent text-tinta-suave"}`}
          >
            {v.texto}
            {v.id === "avisos" && avisosAbiertos > 0 ? (
              <span className="absolute top-1.5 right-1.5 rounded-full bg-ambar px-1.5 font-mono text-[0.6875rem] leading-4 text-sobre-ambar tabular-nums">
                {avisosAbiertos}
                <span className="sr-only"> pendientes</span>
              </span>
            ) : null}
          </button>
        ))}
      </nav>
    </div>
  );
}
