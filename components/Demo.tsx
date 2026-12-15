"use client";

import { useState } from "react";
import { verTelefonoDe } from "@/lib/acciones";
import { cambiar, useEstado } from "@/lib/almacen";
import { avisosAbiertos } from "@/lib/consultas";
import { elegirLocal, useLocalElegido } from "@/lib/local-elegido";
import { NEGOCIO, nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { BarraDemo } from "./BarraDemo";
import { ElegirLocal } from "./ElegirLocal";
import { COLOR_LOCAL, Lateral, SECCIONES, type Seccion } from "./Lateral";
import { PantallaAvisos, type PestanaAvisos } from "./Avisos";
import { PantallaAjustes } from "./PantallaAjustes";
import { PantallaCaja } from "./PantallaCaja";
import { PantallaFinanzas } from "./PantallaFinanzas";
import { PantallaClientes } from "./PantallaClientes";
import { PantallaMostrador } from "./PantallaMostrador";
import { IconoAjustes } from "./Iconos";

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
          <header className="flex items-center gap-x-2.5 border-b border-borde bg-lateral px-4 py-1.5 lg:hidden">
            <h1 className="flex items-center gap-2.5 text-[1.0625rem]">
              <span aria-hidden className="flex size-5.5 items-center justify-center rounded-md bg-tinta">
                <span className="h-1 w-2.5 rounded-full bg-ambar" />
              </span>
              {NEGOCIO}
            </h1>
            {/* El local, en corto: «Local N · Cambiar». */}
            <p className="flex min-w-0 items-center gap-1.5 text-sm whitespace-nowrap">
              <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: COLOR_LOCAL[local] }} />
              {nombreLocal(local)}
            </p>
            <button
              type="button"
              onClick={cambiarLocal}
              className="flex min-h-11 items-center px-1 text-sm whitespace-nowrap text-tinta-suave underline decoration-borde-fuerte underline-offset-4"
            >
              Cambiar<span className="sr-only"> de local</span>
            </button>
            <button
              type="button"
              onClick={() => irA("ajustes")}
              aria-current={izquierda === "ajustes" ? "page" : undefined}
              className="ml-auto flex min-h-11 items-center gap-1.5 px-1 text-sm text-tinta-suave"
            >
              <IconoAjustes />
              Ajustes
            </button>
          </header>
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
                key={`${pestanaAvisos}-${estado.locales[local].clienteActivo}`}
                estado={estado}
                local={local}
                hacer={hacer}
                pestanaInicial={pestanaAvisos}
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
              {/* La simulación se dice: en la demo no sale ningún mensaje de verdad. */}
              {novedad.persona ? <span className="text-tinta-tenue"> En la demo es simulado.</span> : null}
            </span>
            {novedad.persona ? (
              <button type="button" onClick={() => verNovedad(novedad.persona!)} className="min-h-11 px-2 text-ambar-texto">
                {novedad.persona === "dueno" ? "Ver en Finanzas" : "Ver conversación"}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <nav aria-label="Principal" className="grid grid-cols-5 border-t border-borde bg-lateral pb-[env(safe-area-inset-bottom)] lg:hidden">
        {SECCIONES.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-current={vista === v.id ? "page" : undefined}
            onClick={() => irA(v.id)}
            className={`relative min-h-14 min-w-0 border-t-2 text-xs ${vista === v.id ? "border-tinta text-tinta" : "border-transparent text-tinta-suave"}`}
          >
            {v.corto}
            {v.id === "avisos" && pendientes > 0 ? (
              <span className="absolute top-1.5 right-1.5 rounded-full bg-ambar px-1.5 font-mono text-[0.6875rem] leading-4 text-sobre-ambar tabular-nums">
                {pendientes}
                <span className="sr-only"> pendientes</span>
              </span>
            ) : null}
          </button>
        ))}
      </nav>
    </div>
  );
}
