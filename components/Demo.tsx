"use client";

import { useEffect, useState } from "react";
import { cambiar, useEstado } from "@/lib/almacen";
import { localQueVe, novedadParaRol, vistaQueVe } from "@/lib/acceso";
import { aplicar, type Comando, type Pedido } from "@/lib/comandos";
import { avisosAbiertos } from "@/lib/consultas";
import { elegirLocal, useLocalElegido } from "@/lib/local-elegido";
import { NEGOCIO } from "@/lib/negocio";
import { avisoAlSalir } from "@/lib/sincronizacion/conexion";
import { nuevoId } from "@/lib/sincronizacion/id";
import { horaDePared } from "@/lib/sincronizacion/reloj";
import type { Estado, LocalId, Rol } from "@/lib/tipos";
import { BarraDemo } from "./BarraDemo";
import { BarraNovedad } from "./BarraNovedad";
import { CabeceraMovil, NavegacionMovil } from "./BarrasMovil";
import { ElegirLocal } from "./ElegirLocal";
import { EstadoConexion } from "./EstadoConexion";
import { Lateral, type Seccion } from "./Lateral";
import { PantallaAvisos } from "./Avisos";
import { PantallaAjustes } from "./PantallaAjustes";
import { PantallaCaja } from "./PantallaCaja";
import { PantallaFinanzas } from "./PantallaFinanzas";
import { PantallaClientes } from "./PantallaClientes";
import { PantallaDetailing } from "./PantallaDetailing";
import { PantallaEntrar } from "./PantallaEntrar";
import { PantallaLogin } from "./PantallaLogin";
import { PantallaMostrador } from "./PantallaMostrador";
import { guardarRol, useRol } from "./usarAcceso";
import { useSincronizacion } from "./usarSincronizacion";

/** A quién le salió un WhatsApp: al cliente o al dueño (el resumen, en Finanzas). */
export type Persona = "cliente" | "dueno";
/**
 * Con `persona`, salió un WhatsApp: la confirmación dice que en la demo es simulado.
 * Con `enlace`, ofrece abrirlo en el WhatsApp propio (S22). Con `deshacer`, el pedido que vuelve atrás (por ejemplo, un cobro).
 */
export type Novedad = { texto: string; persona?: Persona; enlace?: string | null; deshacer?: Pedido };
/** Lo que hace el usuario es un pedido: Demo lo vuelve un comando (con id, hora y local) y lo aplica. */
export type Hacer = (pedido: Pedido, novedad?: Novedad) => void;
/** Los botones de la barra de la demo (adelantar el reloj): no son comandos y se van con la demo (T5). */
export type DeLaDemo = (accion: (e: Estado) => Estado, novedad?: Novedad) => void;

/** La demo en la pestaña (con las claves de demo) queda solo en desarrollo, hasta que T5 la saque. */
const DEMO_SIN_CUENTA = process.env.NODE_ENV !== "production";

export function Demo() {
  const [novedad, setNovedad] = useState<Novedad | null>(null);
  // Con sesión, el estado es el del servidor con lo pendiente encima (S1, S4). Sin sesión, «Entrar» (S3);
  // en desarrollo también se puede seguir con la demo en la pestaña.
  const sync = useSincronizacion((rechazos) =>
    setNovedad({ texto: rechazos.length === 1 ? `No se guardó: ${rechazos[0].motivo}` : `No se guardaron ${rechazos.length} cambios: ${rechazos[0].motivo}` }),
  );
  const enServidor = sync.foto.modo === "servidor";
  const [demoSinCuenta, setDemoSinCuenta] = useState(false);
  const deLaPestana = useEstado();
  const estado = enServidor ? sync.foto.estado : deLaPestana;
  const [vista, setVista] = useState<Seccion>("mostrador");
  // Todo lo que se ve es del local elegido al entrar (S32). `undefined` hasta leer lo guardado.
  const elegido = useLocalElegido();
  // Con sesión, el rol es el de la cuenta (lo dice el servidor). En la demo, quién entró con su clave de demo (S10).
  const rolDemo = useRol();
  const rol = enServidor ? sync.foto.rol : rolDemo;
  // La pestaña del navegador también lleva el nombre de Ajustes.
  const negocio = estado?.negocio;
  useEffect(() => {
    if (negocio) document.title = `${negocio} · Demo`;
  }, [negocio]);

  const cargando = <p className="p-6 text-tinta-suave">Preparando la demo…</p>;
  // Sin internet y sin nada guardado: espera (y reintenta sola) diciendo que no hay conexión, nunca la demo.
  if (sync.foto.modo === "cargando")
    return (
      <div className="flex h-dvh flex-col">
        <EstadoConexion foto={sync.foto} />
        {cargando}
      </div>
    );
  if (elegido === undefined) return cargando;
  if (sync.foto.modo === "entrar" && !demoSinCuenta) {
    const entrar = async (email: string, clave: string) => {
      const motivo = await sync.entrar(email, clave);
      if (!motivo) {
        setVista("mostrador");
        setNovedad(null);
      }
      return motivo;
    };
    return (
      <div className="flex h-dvh flex-col">
        <PantallaLogin negocio={NEGOCIO} entrar={entrar} probarDemo={DEMO_SIN_CUENTA ? () => setDemoSinCuenta(true) : undefined} />
      </div>
    );
  }
  // Hasta leer el estado y el local guardado no se muestra nada: así no aparece un rato la pantalla equivocada.
  // Con sesión, hasta que el servidor dice el rol tampoco.
  if (!estado || rol === undefined || (enServidor && rol === null)) return cargando;

  // El encargado ve siempre su local; el dueño, el que eligió. `null`: todavía nadie entró o no eligió.
  const local = rol === null ? null : localQueVe(rol, elegido);
  const deLaDemo: DeLaDemo = (accion, nueva) => {
    cambiar(accion);
    setNovedad(nueva ?? null);
  };
  const hacer: Hacer = (pedido, nueva) => {
    if (enServidor) {
      // La hora la pone el equipo: sin internet el comando espera en la cola con la hora en que se hizo.
      sync.hacer({ ...pedido, id: nuevoId(), hora: horaDePared(new Date()), local } as Comando);
      setNovedad(nueva ?? null);
      return;
    }
    const comando: Comando = { ...pedido, id: nuevoId(), hora: estado.ahora, local };
    deLaDemo((e) => aplicar(e, comando), nueva);
  };
  // Con sesión no hay reloj de demo (sus botones no son comandos y el servidor no los vería): va el estado de la conexión.
  const barra = enServidor ? <EstadoConexion foto={sync.foto} /> : <BarraDemo estado={estado} hacer={deLaDemo} />;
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
    if (!enServidor) {
      guardarRol(null);
      irA("mostrador");
      return;
    }
    // Lo que no llegó al servidor se borra del equipo al salir (S3, S4): se avisa antes.
    const aviso = avisoAlSalir(sync.foto.pendientes);
    if (aviso && !window.confirm(aviso)) return;
    sync.salir().then(
      () => irA("mostrador"),
      () => setNovedad({ texto: "No se pudo salir. Revisá la conexión." }),
    );
  };

  if (rol === null) {
    return (
      <div className="flex h-dvh flex-col">
        {barra}
        <PantallaEntrar estado={estado} alEntrar={entrarComo} />
      </div>
    );
  }

  if (local === null) {
    return (
      <div className="flex h-dvh flex-col">
        {barra}
        <ElegirLocal estado={estado} elegir={entrarA} salir={salir} />
      </div>
    );
  }

  const cambiarLocal = () => elegirLocal(null);

  const pendientes = avisosAbiertos(estado, local).length;
  // Lo que el rol no ve (Finanzas y Ajustes para el encargado) vuelve a Inicio.
  const izquierda = vistaQueVe(rol, vista);

  return (
    <div className="flex h-dvh flex-col">
      {barra}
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
        novedad={novedadParaRol(rol, novedad)}
        verFinanzas={() => irA("finanzas")}
        deshacer={() => novedad?.deshacer && hacer(novedad.deshacer, { texto: "Listo, se deshizo." })}
      />

      <NavegacionMovil vista={izquierda} irA={irA} pendientes={pendientes} rol={rol} />
    </div>
  );
}
