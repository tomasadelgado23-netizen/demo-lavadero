"use client";

import { useEffect, useState } from "react";
import { verTelefonoDe } from "@/lib/acciones";
import { cambiar, useEstado } from "@/lib/almacen";
import { avisosAbiertos } from "@/lib/consultas";
import { elegirLocal, useLocalElegido } from "@/lib/local-elegido";
import type { Estado, LocalId } from "@/lib/tipos";
import { BarraDemo } from "./BarraDemo";
import { CabeceraMovil, NavegacionMovil } from "./BarrasMovil";
import { ElegirLocal } from "./ElegirLocal";
import { Lateral, type Seccion } from "./Lateral";
import { PantallaAvisos, type PestanaAvisos } from "./Avisos";
import { PantallaAjustes } from "./PantallaAjustes";
import { PantallaCaja } from "./PantallaCaja";
import { PantallaFinanzas } from "./PantallaFinanzas";
import { PantallaClientes } from "./PantallaClientes";
import { PantallaMostrador } from "./PantallaMostrador";

/** A quién le llegó algo: al cliente (se ve en Conversaciones) o al dueño (el resumen, en Finanzas). */
export type Persona = "cliente" | "dueno";
/** Con `persona`, salió un WhatsApp y la confirmación ofrece ir a verlo. Sin ella, es solo una confirmación. */
export type Novedad = { texto: string; persona?: Persona };
export type Hacer = (accion: (e: Estado) => Estado, novedad?: Novedad) => void;

export function Demo() {
  const estado = useEstado();
  const [vista, setVista] = useState<Seccion>("mostrador");
  // Todo lo que se ve es del local elegido al entrar (S32). `undefined` hasta leer lo guardado.
  const elegido = useLocalElegido();
  const [novedad, setNovedad] = useState<Novedad | null>(null);
  // Notificaciones abre en Pendientes; «Ver chat» y «Ver conversación» la abren en Conversaciones.
  const [pestanaAvisos, setPestanaAvisos] = useState<PestanaAvisos>("pendientes");
  // La pestaña del navegador también lleva el nombre de Ajustes.
  const negocio = estado?.negocio;
  useEffect(() => {
    if (negocio) document.title = `${negocio} · Demo`;
  }, [negocio]);

  // Hasta leer el estado y el local guardado no se muestra nada: así no aparece un rato la pantalla equivocada.
  if (!estado || elegido === undefined) return <p className="p-6 text-tinta-suave">Preparando la demo…</p>;

  const hacer: Hacer = (accion, nueva) => {
    cambiar(accion);
    setNovedad(nueva ?? null);
  };
  const irA = (v: Seccion) => {
    setVista(v);
    setPestanaAvisos("pendientes");
    setNovedad(null);
  };
  const entrarA = (l: LocalId) => {
    elegirLocal(l);
    irA("mostrador");
  };

  if (elegido === null) {
    return (
      <div className="flex h-dvh flex-col">
        <BarraDemo estado={estado} hacer={hacer} alReiniciar={() => irA("mostrador")} />
        <ElegirLocal estado={estado} elegir={entrarA} />
      </div>
    );
  }

  const local = elegido;
  const cambiarLocal = () => elegirLocal(null);
  const verChat = (clienteId: string) => {
    cambiar((e) => verTelefonoDe(e, local, clienteId));
    setVista("avisos");
    setPestanaAvisos("conversaciones");
    setNovedad(null);
  };
  const verNovedad = (persona: Persona) => {
    if (persona === "dueno") return irA("finanzas");
    setVista("avisos");
    setPestanaAvisos("conversaciones");
    setNovedad(null);
  };

  const pendientes = avisosAbiertos(estado, local).length;
  const izquierda = vista;

  return (
    <div className="flex h-dvh flex-col">
      <BarraDemo estado={estado} hacer={hacer} alReiniciar={() => irA("mostrador")} />
      <div className="relative flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] 2xl:grid-cols-[15rem_minmax(0,1fr)]">
        <Lateral estado={estado} local={local} seccion={izquierda} irA={irA} cambiarLocal={cambiarLocal} />
        <div className="flex min-h-0 flex-1 flex-col">
          <CabeceraMovil negocio={estado.negocio} local={local} seccion={izquierda} irA={irA} cambiarLocal={cambiarLocal} />
          {/* Con la `key`, cambiar de sección o de local arranca arriba de todo y Finanzas vuelve al local elegido. */}
          <main key={`${izquierda}-${local}`} className="@container relative min-h-0 flex-1 overflow-y-auto px-4 py-5 lg:px-8 lg:py-7 bajita:py-5">
            {izquierda === "finanzas" ? (
              <PantallaFinanzas estado={estado} local={local} />
            ) : izquierda === "ajustes" ? (
              <PantallaAjustes estado={estado} local={local} hacer={hacer} />
            ) : izquierda === "clientes" ? (
              <PantallaClientes estado={estado} local={local} hacer={hacer} verChat={verChat} />
            ) : izquierda === "caja" ? (
              <PantallaCaja estado={estado} local={local} hacer={hacer} />
            ) : izquierda === "avisos" ? (
              <PantallaAvisos
                estado={estado}
                local={local}
                hacer={hacer}
                pestana={pestanaAvisos}
                elegirPestana={setPestanaAvisos}
                verChat={verChat}
              />
            ) : (
              <PantallaMostrador estado={estado} hacer={hacer} local={local} />
            )}
          </main>
        </div>
      </div>

      <div role="status">
        {novedad ? (
          <div key={novedad.texto} className="llega flex min-h-14 items-center gap-3 border-t border-borde bg-hundido px-4 py-1.5 lg:px-8">
            <span className="flex-1">
              {novedad.texto}
              {/* La simulación se dice: en la demo no sale ningún mensaje solo (S9). */}
              {novedad.persona ? (
                <span className="text-tinta-tenue">
                  {" "}En la demo no sale solo por WhatsApp: lo mandás desde {novedad.persona === "dueno" ? "Finanzas" : "la conversación"}.
                </span>
              ) : null}
            </span>
            {novedad.persona ? (
              <button type="button" onClick={() => verNovedad(novedad.persona!)} className="min-h-11 px-2 text-ambar-texto">
                {novedad.persona === "dueno" ? "Ver en Finanzas" : "Ver conversación"}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <NavegacionMovil vista={vista} irA={irA} pendientes={pendientes} />
    </div>
  );
}
