"use client";

import { useEffect, useMemo, useState } from "react";
import { esRolConocido, localQueVe, vistaQueVe, type Seccion } from "@/lib/acceso";
import { authCliente } from "@/lib/auth-cliente";
import { admitir, type Comando } from "@/lib/comandos";
import { avisosAbiertos } from "@/lib/consultas";
import { SERVICIO_DETAILING } from "@/lib/detailing";
import { elegirLocal, useLocalElegido } from "@/lib/local-elegido";
import { NEGOCIO, nombreLocal } from "@/lib/negocio";
import { hashDe, leerRuta } from "@/lib/rutas";
import { nuevoId } from "@/lib/sincronizacion/id";
import { crearSalida } from "@/lib/sincronizacion/salida";
import { SIN_LOCAL } from "@/lib/sincronizacion/sincronizador";
import { horaDePared } from "@/lib/sincronizacion/reloj";
import type { Estado, LocalId, Rol } from "@/lib/tipos";
import { crearFreno } from "@/lib/toques";
import { moverConFlechas, zonaQueSeBaja } from "@/lib/flechas";
import { AvisoActualizar } from "./AvisoActualizar";
import { AvisoSinGuardar, BarraNovedad } from "./BarraNovedad";
import { CambiarClave } from "./CambiarClave";
import { FlechasDeBajar } from "./FlechasDeBajar";
import { CabeceraMovil, NavegacionMovil } from "./BarrasMovil";
import { ElegirLocal } from "./ElegirLocal";
import { EstadoConexion } from "./EstadoConexion";
import { Lateral } from "./Lateral";
import { PantallaAvisos } from "./Avisos";
import { PantallaAjustes } from "./PantallaAjustes";
import { PantallaCaja } from "./PantallaCaja";
import { PantallaFinanzas } from "./PantallaFinanzas";
import { PantallaClientes } from "./PantallaClientes";
import { PantallaDetailing } from "./PantallaDetailing";
import { PantallaEspera } from "./PantallaEspera";
import { PantallaLogin } from "./PantallaLogin";
import { PantallaMostrador } from "./PantallaMostrador";
import { limpiarCacheDeLaApp } from "./RegistrarSW";
import type { Hacer } from "./tipos-app";
import { useActualizacion } from "./usarActualizacion";
import { guardarSinLeer, useAvisos } from "./usarAvisos";
import { useBorradorAuto } from "./usarBorradorAuto";
import { irAlHash, useHash } from "./usarHash";
import { useOcupado } from "./usarOcupado";
import { useAhora } from "./usarReloj";
import { useSincronizacion } from "./usarSincronizacion";

/** Le dieron un rol más nuevo que esta versión: al actualizarse lo conoce. */
const ROL_DESCONOCIDO = "Esta versión de la app no conoce tu rol. Recargá la página.";

/** El nombre de quien entró, para el menú. Sin internet no se sabe: queda «Mi cuenta». */
function useNombreDeUsuario(adentro: boolean) {
  const [nombre, setNombre] = useState<string | null>(null);
  useEffect(() => {
    if (!adentro) return;
    let vigente = true;
    authCliente.getSession().then(
      ({ data }) => {
        if (vigente) setNombre(data?.user.name.trim() || null);
      },
      () => {},
    );
    return () => {
      vigente = false;
      setNombre(null);
    };
  }, [adentro]);
  return nombre;
}

/**
 * La sección elegida. Lo escrito en «Cargar vehículo» vive acá, uno para Inicio y
 * otro para Detailing: ir a otra sección no lo pierde (QA total, S4).
 */
export function Secciones(props: { seccion: Seccion; estado: Estado; local: LocalId; rol: Rol; hacer: Hacer; cambiarClave: () => void; limpiarNovedad: () => void }) {
  const { seccion, estado, local, rol, hacer, cambiarClave, limpiarNovedad } = props;
  const enInicio = useBorradorAuto(estado);
  const enDetailing = useBorradorAuto(estado, SERVICIO_DETAILING);
  return (
    // Con la `key`, cambiar de sección arranca arriba de todo.
    <main key={seccion} tabIndex={-1} className="outline-none @container barra-con-mouse relative min-h-0 flex-1 overflow-y-auto px-4 py-5 lg:px-8 lg:py-7 bajita:py-5">
      {seccion === "finanzas" ? (
        <PantallaFinanzas estado={estado} local={local} />
      ) : seccion === "ajustes" ? (
        <PantallaAjustes estado={estado} local={local} rol={rol} hacer={hacer} cambiarClave={cambiarClave} limpiarNovedad={limpiarNovedad} />
      ) : seccion === "clientes" ? (
        <PantallaClientes estado={estado} local={local} hacer={hacer} />
      ) : seccion === "caja" ? (
        <PantallaCaja estado={estado} local={local} rol={rol} hacer={hacer} />
      ) : seccion === "detailing" ? (
        <PantallaDetailing estado={estado} hacer={hacer} local={local} borrador={enDetailing} />
      ) : seccion === "avisos" ? (
        <PantallaAvisos estado={estado} local={local} hacer={hacer} />
      ) : (
        <PantallaMostrador estado={estado} hacer={hacer} local={local} borrador={enInicio} />
      )}
    </main>
  );
}

/** La app: entrar con la cuenta (S3) y trabajar sobre el estado del servidor con lo pendiente encima (S1, S4). */
export function App() {
  useEffect(() => {
    // En la captura: también frena los menús del navegador (`popover`) y los enlaces.
    const frenar = crearFreno();
    window.addEventListener("click", frenar, true);
    // Las flechas del teclado bajan la hoja o la pantalla: en la notebook del local no anda la rueda del mouse.
    const flechas = (ev: KeyboardEvent) => moverConFlechas(ev, zonaQueSeBaja(document));
    window.addEventListener("keydown", flechas);
    return () => {
      window.removeEventListener("click", frenar, true);
      window.removeEventListener("keydown", flechas);
    };
  }, []);
  const { novedad, setNovedad, sinGuardarDe, rechazar, vetar, entendido } = useAvisos();
  const sync = useSincronizacion(rechazar);
  // Con una versión nueva en el servidor, se recarga sola en un buen momento.
  const actualizacion = useActualizacion(sync.foto);
  // La hora de la pantalla es la del reloj del equipo, en Córdoba (S5): avanza sola.
  const ahora = useAhora();
  const delServidor = sync.foto.estado;
  const estado = useMemo(() => (delServidor ? { ...delServidor, ahora } : null), [delServidor, ahora]);
  const rol = sync.foto.rol;
  // La sección vive en la URL (S3): recargar no la pierde y «atrás» vuelve a la anterior.
  const vista = leerRuta(useHash()).seccion;
  const usuario = useNombreDeUsuario(sync.foto.modo === "servidor");
  // Todo lo que se ve es del local elegido al entrar (S32). `undefined` hasta leer lo guardado.
  const elegido = useLocalElegido();
  // «Salir»: uno solo aunque se toque dos veces, con plazo para mandar lo pendiente y «Saliendo…» mientras dura.
  const [saliendo, setSaliendo] = useState(false);
  useOcupado("saliendo", saliendo);
  // Lo de abajo que no vuelve a salir: lo que no se guardó y un WhatsApp que falta mandar.
  const sinGuardar = sinGuardarDe(rol);
  useOcupado("rechazo", sinGuardar.length > 0);
  useOcupado("novedad", Boolean(novedad?.enlace));
  // «Cambiar mi clave» (onboarding S1): la hoja, abierta o no.
  const [cambiandoClave, setCambiandoClave] = useState(false);
  // Cerrada la sesión, se borra la caché de la app: en un equipo compartido no queda nada del que se fue.
  const cerrarSesion = () => sync.salir().then(() => {
    guardarSinLeer([]);
    return limpiarCacheDeLaApp();
  });
  const [salida] = useState(() =>
    crearSalida({
      pendientes: () => sync.pendientesAlSalir(),
      confirmar: (aviso) => window.confirm(aviso),
      salir: cerrarSesion,
      alCambiar: setSaliendo,
    }),
  );
  // La pestaña del navegador también lleva el nombre de Ajustes.
  const negocio = estado?.negocio;
  useEffect(() => {
    if (negocio) document.title = negocio;
  }, [negocio]);

  const cargando = <p className="p-6 text-tinta-suave">Cargando…</p>;
  // Sin internet y sin nada guardado: espera (y reintenta sola) diciendo que no hay conexión.
  if (sync.foto.modo === "cargando")
    return (
      <div className="flex h-dvh flex-col">
        <EstadoConexion foto={sync.foto} />
        {cargando}
      </div>
    );
  if (elegido === undefined) return cargando;
  // Entró, pero su usuario no tiene local asignado: lo dice y deja salir.
  if (sync.foto.modo === "sinLocal")
    return (
      <div className="flex h-dvh flex-col">
        <PantallaEspera texto={SIN_LOCAL} salir={cerrarSesion} />
      </div>
    );
  if (sync.foto.modo === "entrar") {
    const entrar = async (email: string, clave: string) => {
      const motivo = await sync.entrar(email, clave);
      if (!motivo) {
        irAlHash(hashDe("mostrador"), true);
        setNovedad(null);
      }
      return motivo;
    };
    return (
      <div className="flex h-dvh flex-col">
        <PantallaLogin
          negocio={NEGOCIO}
          entrar={entrar}
          aviso={sync.foto.sinBorrarEnEquipo ? "Saliste, pero no se pudo borrar de este equipo lo que había quedado. Se borra cuando entre otra cuenta." : null}
        />
        <FlechasDeBajar />
      </div>
    );
  }
  // Hasta leer el estado y el local guardado no se muestra nada: así no aparece un rato la pantalla equivocada.
  // Hasta que el servidor dice el rol tampoco.
  if (!estado || rol === null) {
    // Entró pero no se pudo traer el estado: el motivo y «Salir» (vuelve a probar sola).
    if (sync.foto.problema)
      return (
        <div className="flex h-dvh flex-col">
          <EstadoConexion foto={sync.foto} />
          <PantallaEspera texto={sync.foto.problema} salir={cerrarSesion} />
        </div>
      );
    return cargando;
  }

  const barra = (
    <>
      <EstadoConexion foto={sync.foto} />
      <AvisoActualizar {...actualizacion} />
    </>
  );
  const sinLeer = <AvisoSinGuardar textos={sinGuardar} entendido={() => entendido(rol)} />;
  if (!esRolConocido(rol))
    return (
      <div className="flex h-dvh flex-col">
        {barra}
        <PantallaEspera texto={ROL_DESCONOCIDO} salir={cerrarSesion} />
        {sinLeer}
      </div>
    );

  // El encargado ve siempre su local; el dueño, el que eligió. `null`: todavía no eligió.
  const local = localQueVe(rol, elegido);
  const hacer: Hacer = (pedido, nueva) => {
    // Lo que una regla de lo nuevo no deja (por ejemplo, Listo sin pasar por secado) no se encola: lo dice, como un rechazo.
    const motivo = admitir(estado, pedido);
    // La hora la pone el equipo: sin internet el comando espera en la cola con la hora en que se hizo.
    const comando = { ...pedido, id: nuevoId(), hora: horaDePared(new Date()), local } as Comando;
    if (motivo) return vetar({ comando, motivo }, estado);
    sync.hacer(comando);
    setNovedad(nueva ?? null);
  };
  const irA = (v: Seccion) => {
    irAlHash(hashDe(v));
    setNovedad(null);
  };
  const entrarA = (l: LocalId) => {
    elegirLocal(l);
    irA("mostrador");
  };
  const salir = () => {
    // Lo que no llegó al servidor se borra del equipo al salir (S3, S4): primero se intenta mandar, y si queda algo se avisa.
    void salida().then((fin) => {
      if (fin === "salio") irA("mostrador");
      else if (fin === "error") setNovedad({ texto: "No se pudo salir. Revisá la conexión." });
    });
  };

  if (local === null) {
    return (
      <div className="flex h-dvh flex-col">
        {barra}
        <ElegirLocal estado={estado} elegir={entrarA} salir={salir} saliendo={saliendo} />
        {sinLeer}
        <FlechasDeBajar />
      </div>
    );
  }

  const cambiarLocal = () => elegirLocal(null);
  const cambiarClave = () => setCambiandoClave(true);

  const pendientes = avisosAbiertos(estado, local).length;
  // Lo que el rol no ve (Finanzas para el encargado) vuelve a Inicio.
  const izquierda = vistaQueVe(rol, vista);

  return (
    <div className="flex h-dvh flex-col">
      {barra}
      <div className="relative flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[13rem_minmax(0,1fr)]">
        <Lateral estado={estado} local={local} seccion={izquierda} irA={irA} cambiarLocal={cambiarLocal} rol={rol} usuario={usuario} salir={salir} saliendo={saliendo} cambiarClave={cambiarClave} />
        <div className="flex min-h-0 flex-1 flex-col">
          <CabeceraMovil lugar={nombreLocal(estado, local)} seccion={izquierda} irA={irA} cambiarLocal={cambiarLocal} rol={rol} usuario={usuario} salir={salir} saliendo={saliendo} cambiarClave={cambiarClave} />
          {/* La `key`: al cambiar de local (o salir) se vacía lo escrito y todo vuelve al local elegido. */}
          <Secciones key={local} seccion={izquierda} estado={estado} local={local} rol={rol} hacer={hacer} cambiarClave={cambiarClave} limpiarNovedad={() => setNovedad(null)} />
          <FlechasDeBajar />
        </div>
      </div>

      {sinLeer}
      <BarraNovedad novedad={novedad} deshacer={() => novedad?.deshacer && hacer(novedad.deshacer, { texto: "Listo, se deshizo." })} />

      <NavegacionMovil vista={izquierda} irA={irA} pendientes={pendientes} />

      <CambiarClave abierta={cambiandoClave} cerrar={() => setCambiandoClave(false)} />
    </div>
  );
}
