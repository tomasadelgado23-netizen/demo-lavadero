"use client";

import { useEffect, useRef, useState } from "react";
import { cambiar, useEstado } from "@/lib/almacen";
import { sonar } from "@/lib/navegador";
import { NEGOCIO } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { BarraDemo } from "./BarraDemo";
import { DE_UN_LOCAL, Lateral, type Seccion } from "./Lateral";
import { PantallaAvisos } from "./Avisos";
import { PantallaAjustes } from "./PantallaAjustes";
import { PantallaCaja } from "./PantallaCaja";
import { PantallaFinanzas } from "./PantallaFinanzas";
import { PantallaCargar } from "./PantallaCargar";
import { PantallaClientes } from "./PantallaClientes";
import { PantallaLavando } from "./PantallaLavando";
import { IconoAchicar, IconoAjustes, IconoChat } from "./Iconos";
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

/** El mismo corte que `lg:` de Tailwind. Solo en la computadora el teléfono se abre y se achica. */
const ESCRITORIO = "(min-width: 64rem)";
const ESPERA_ACHICAR = 6000;

export function Demo() {
  const estado = useEstado();
  const [vista, setVista] = useState<Vista>("cargar");
  const [persona, setPersona] = useState<Persona>("cliente");
  const [local, setLocal] = useState<LocalId>(1);
  const [novedad, setNovedad] = useState<Novedad | null>(null);
  // En la computadora el teléfono está guardado: se abre cuando llega un WhatsApp.
  const [abierto, setAbierto] = useState(false);
  const achicarDespues = useRef<number | null>(null);
  // Se abrió solo y nadie lo tocó todavía: se vuelve a guardar solo.
  const seAbrioSolo = useRef(false);

  const frenar = () => {
    if (achicarDespues.current !== null) window.clearTimeout(achicarDespues.current);
    achicarDespues.current = null;
  };
  const achicar = () => {
    frenar();
    seAbrioSolo.current = false;
    setAbierto(false);
    setVista((v) => (v === "whatsapp" ? "cargar" : v));
  };
  const programarAchicar = () => {
    frenar();
    if (seAbrioSolo.current) achicarDespues.current = window.setTimeout(achicar, ESPERA_ACHICAR);
  };
  const abrir = () => {
    frenar();
    seAbrioSolo.current = false;
    setAbierto(true);
  };
  useEffect(() => frenar, []);

  if (!estado) return <p className="p-6 text-tinta-suave">Preparando la demo…</p>;

  const hacer: Hacer = (accion, nueva) => {
    cambiar(accion);
    setNovedad(nueva ?? null);
    if (nueva?.persona) {
      setPersona(nueva.persona);
      sonar();
      // Si alguien ya está usando el teléfono (lo abrió o tocó algo adentro), no se le cierra.
      if (window.matchMedia(ESCRITORIO).matches && (!abierto || seAbrioSolo.current)) {
        setAbierto(true);
        seAbrioSolo.current = true;
        programarAchicar();
      }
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
    abrir();
  };

  const avisosAbiertos = estado.avisos.filter((a) => !a.resuelto).length;
  // En escritorio el teléfono va encima: "whatsapp" deja «Cargar auto» debajo.
  const izquierda: Seccion = vista === "whatsapp" ? "cargar" : vista;

  // Tocar un local en la barra no saca de Cargar ni de Lavando; desde otra sección, va a Lavando.
  const verLocal = (l: LocalId) => {
    setLocal(l);
    irA(DE_UN_LOCAL.includes(izquierda) ? izquierda : "lavando");
  };

  return (
    <div className="flex h-dvh flex-col">
      <BarraDemo estado={estado} hacer={hacer} alReiniciar={() => irA("cargar")} />
      <div className="relative flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] 2xl:grid-cols-[15rem_minmax(0,1fr)]">
        <Lateral estado={estado} seccion={izquierda} irA={irA} local={local} verLocal={verLocal} />
        <div className={`min-h-0 flex-1 flex-col ${vista === "whatsapp" ? "hidden lg:flex" : "flex"}`}>
          <header className="border-b border-borde bg-lateral px-4 py-3 lg:hidden">
            <h1 className="flex items-center gap-2.5 text-[1.0625rem] font-medium">
              <span aria-hidden className="flex size-5.5 items-center justify-center rounded-md bg-tinta">
                <span className="h-1 w-2.5 rounded-full bg-ambar" />
              </span>
              {NEGOCIO}
              <button
                type="button"
                onClick={() => irA("ajustes")}
                aria-current={izquierda === "ajustes" ? "page" : undefined}
                className="ml-auto flex min-h-11 items-center gap-1.5 px-1 text-sm font-normal text-tinta-suave"
              >
                <IconoAjustes />
                Ajustes
              </button>
            </h1>
          </header>
          {/* Con la `key`, cambiar de sección arranca arriba de todo. */}
          <main key={izquierda} className="relative min-h-0 flex-1 overflow-y-auto px-4 py-5 lg:px-8 lg:py-8 bajita:py-4">
            {izquierda === "finanzas" ? (
              <PantallaFinanzas estado={estado} />
            ) : izquierda === "ajustes" ? (
              <PantallaAjustes estado={estado} hacer={hacer} />
            ) : izquierda === "clientes" ? (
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

        <aside
          aria-label="Teléfono de la demo"
          inert={!abierto && vista !== "whatsapp"}
          // Con el mouse encima espera; tocar algo adentro lo deja abierto.
          onMouseEnter={frenar}
          onMouseLeave={programarAchicar}
          onPointerDown={abrir}
          onFocus={abrir}
          className={`min-h-0 flex-1 ${vista === "whatsapp" ? "flex" : "hidden lg:flex"} lg:absolute lg:inset-y-0 lg:right-0 lg:z-20 lg:w-[23rem] lg:duration-300 lg:ease-out lg:motion-safe:transition-[translate,opacity] 2xl:w-[29rem] ${
            abierto ? "" : "lg:pointer-events-none lg:translate-x-[calc(100%+2rem)] lg:opacity-0"
          }`}
        >
          <Telefono estado={estado} hacer={hacer} persona={persona} setPersona={setPersona} />
          <button
            type="button"
            onClick={achicar}
            aria-label="Guardar el teléfono"
            className="absolute top-10 -left-3 hidden size-10 items-center justify-center rounded-full border border-borde-fuerte bg-hundido text-tinta-suave shadow-[0_6px_16px_rgb(0_0_0/0.45)] transition-colors hover:text-tinta lg:flex bajita:top-7"
          >
            <IconoAchicar />
          </button>
        </aside>

        {abierto ? null : (
          <button
            type="button"
            onClick={abrir}
            className="absolute right-6 bottom-5 z-10 hidden h-13 items-center gap-2.5 rounded-full border border-borde-fuerte bg-hundido pr-4.5 pl-2 text-sm shadow-[0_10px_30px_rgb(0_0_0/0.5)] transition-colors hover:bg-superficie lg:flex"
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-chat text-chat-tinta">
              <IconoChat />
            </span>
            WhatsApp simulado
          </button>
        )}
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
