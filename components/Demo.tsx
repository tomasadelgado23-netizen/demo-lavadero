"use client";

import { useEffect, useState } from "react";
import { cambiar, useEstado } from "@/lib/almacen";
import { localQueVe, puedeVer } from "@/lib/acceso";
import { avisosAbiertos } from "@/lib/consultas";
import { elegirLocal, useLocalElegido } from "@/lib/local-elegido";
import type { Estado, LocalId, Rol } from "@/lib/tipos";
import { BarraDemo } from "./BarraDemo";
import { BarraNovedad } from "./BarraNovedad";
import { CabeceraMovil, NavegacionMovil } from "./BarrasMovil";
import { ElegirLocal } from "./ElegirLocal";
import { Lateral, type Seccion } from "./Lateral";
import { PantallaAvisos } from "./Avisos";
import { PantallaAjustes } from "./PantallaAjustes";
import { PantallaCaja } from "./PantallaCaja";
import { PantallaFinanzas } from "./PantallaFinanzas";
import { PantallaClientes } from "./PantallaClientes";
import { PantallaDetailing } from "./PantallaDetailing";
import { PantallaEntrar } from "./PantallaEntrar";
import { PantallaMostrador } from "./PantallaMostrador";
import { guardarRol, useRol } from "./usarAcceso";

/** A quién le salió un WhatsApp: al cliente o al dueño (el resumen, en Finanzas). */
export type Persona = "cliente" | "dueno";
/**
 * Con `persona`, salió un WhatsApp: la confirmación dice que en la demo es simulado.
 * Con `enlace`, ofrece abrirlo en el WhatsApp propio (S22). Con `deshacer`, volver atrás (por ejemplo, un cobro).
 */
export type Novedad = { texto: string; persona?: Persona; enlace?: string | null; deshacer?: (e: Estado) => Estado };
export type Hacer = (accion: (e: Estado) => Estado, novedad?: Novedad) => void;

export function Demo() {
  const estado = useEstado();
  const [vista, setVista] = useState<Seccion>("mostrador");
  // Todo lo que se ve es del local elegido al entrar (S32). `undefined` hasta leer lo guardado.
  const elegido = useLocalElegido();
  // Quién entró con su clave (S10). Protección de demo, no seguridad: todo vive en el navegador.
  const rol = useRol();
  const [novedad, setNovedad] = useState<Novedad | null>(null);
  // La pestaña del navegador también lleva el nombre de Ajustes.
  const negocio = estado?.negocio;
  useEffect(() => {
    if (negocio) document.title = `${negocio} · Demo`;
  }, [negocio]);

  // Hasta leer el estado y el local guardado no se muestra nada: así no aparece un rato la pantalla equivocada.
  if (!estado || elegido === undefined || rol === undefined) return <p className="p-6 text-tinta-suave">Preparando la demo…</p>;

  const hacer: Hacer = (accion, nueva) => {
    cambiar(accion);
    setNovedad(nueva ?? null);
  };
  const irA = (v: Seccion) => {
    setVista(v);
    setNovedad(null);
  };
  const entrarA = (l: LocalId) => {
    elegirLocal(l);
    irA("mostrador");
  };

  const entrarComo = (r: Rol) => {
    guardarRol(r);
    irA("mostrador");
  };
  const salir = () => {
    guardarRol(null);
    irA("mostrador");
  };

  if (rol === null) {
    return (
      <div className="flex h-dvh flex-col">
        <BarraDemo estado={estado} hacer={hacer} alReiniciar={() => irA("mostrador")} />
        <PantallaEntrar estado={estado} alEntrar={entrarComo} />
      </div>
    );
  }

  // El encargado ve siempre su local; el dueño, el que eligió.
  const local = localQueVe(rol, elegido);
  if (local === null) {
    return (
      <div className="flex h-dvh flex-col">
        <BarraDemo estado={estado} hacer={hacer} alReiniciar={() => irA("mostrador")} />
        <ElegirLocal estado={estado} elegir={entrarA} salir={salir} />
      </div>
    );
  }

  const cambiarLocal = () => elegirLocal(null);

  const pendientes = avisosAbiertos(estado, local).length;
  // Lo que el rol no ve (Finanzas y Ajustes para el encargado) vuelve a Inicio.
  const izquierda = puedeVer(rol, vista) ? vista : "mostrador";

  return (
    <div className="flex h-dvh flex-col">
      <BarraDemo estado={estado} hacer={hacer} alReiniciar={() => irA("mostrador")} />
      <div className="relative flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] 2xl:grid-cols-[15rem_minmax(0,1fr)]">
        <Lateral estado={estado} local={local} seccion={izquierda} irA={irA} cambiarLocal={cambiarLocal} rol={rol} salir={salir} />
        <div className="flex min-h-0 flex-1 flex-col">
          <CabeceraMovil negocio={estado.negocio} local={local} seccion={izquierda} irA={irA} cambiarLocal={cambiarLocal} rol={rol} salir={salir} />
          {/* Con la `key`, cambiar de sección o de local arranca arriba de todo y Finanzas vuelve al local elegido. */}
          <main key={`${izquierda}-${local}`} className="@container sin-barra relative min-h-0 flex-1 overflow-y-auto px-4 py-5 lg:px-8 lg:py-7 bajita:py-5">
            {izquierda === "finanzas" ? (
              <PantallaFinanzas estado={estado} local={local} verClientes={() => irA("clientes")} />
            ) : izquierda === "ajustes" ? (
              <PantallaAjustes estado={estado} local={local} hacer={hacer} />
            ) : izquierda === "clientes" ? (
              <PantallaClientes estado={estado} local={local} hacer={hacer} />
            ) : izquierda === "caja" ? (
              <PantallaCaja estado={estado} local={local} hacer={hacer} />
            ) : izquierda === "detailing" ? (
              <PantallaDetailing estado={estado} hacer={hacer} local={local} />
            ) : izquierda === "avisos" ? (
              <PantallaAvisos estado={estado} local={local} hacer={hacer} />
            ) : (
              <PantallaMostrador estado={estado} hacer={hacer} local={local} />
            )}
          </main>
        </div>
      </div>

      <BarraNovedad
        // El encargado no ve el resumen del dueño (S10): sin «Ver en Finanzas», queda solo el aviso de simulado.
        novedad={novedad?.persona === "dueno" && !puedeVer(rol, "finanzas") ? { ...novedad, persona: "cliente" } : novedad}
        verFinanzas={() => irA("finanzas")}
        deshacer={() => novedad?.deshacer && hacer(novedad.deshacer, { texto: "Listo, se deshizo." })}
      />

      <NavegacionMovil vista={izquierda} irA={irA} pendientes={pendientes} rol={rol} />
    </div>
  );
}
