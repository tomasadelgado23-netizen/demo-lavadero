import { useState } from "react";
import { paraRetirar } from "@/lib/consultas";
import { cuposDe, secadoEn, secadoLibre, textoCupo } from "@/lib/etapas";
import { esperandoEn, lavandoEn, lugaresLibres } from "@/lib/lugares";
import { hashDe, leerRuta } from "@/lib/rutas";
import { ordenarPorSalida } from "@/lib/tablero";
import type { Estado, Lavado, LocalId } from "@/lib/tipos";
import { BotonCargar, CargarAbajo } from "./CabeceraMostrador";
import { Carril } from "./Carril";
import type { Hacer } from "./tipos-app";
import { FormularioAuto } from "./FormularioAuto";
import { HojaCarga } from "./HojaCarga";
import { HojaDelAuto, useHojaDelAuto } from "./HojaDelAuto";
import { ListaSalidas } from "./ListaSalidas";
import { Opciones } from "./Opciones";
import { PestanasMostrador, type Paso } from "./PestanasMostrador";
import { TarjetaDelAuto } from "./TarjetaDelAuto";
import { useBorradorAuto, type BorradorAuto } from "./usarBorradorAuto";
import { useEsEscritorio } from "./usarEscritorio";
import { irAlHash, useHash } from "./usarHash";

const VISTAS = [
  { valor: "etapa", texto: "Por etapa" },
  { valor: "hora", texto: "Por hora" },
] as const;

/**
 * Inicio (S4): los autos por etapa (En cola → Lavando → Secado → Listos) o por
 * hora de salida, y la carga en una hoja aparte. Tocar un auto abre su hoja. El
 * orden de cada columna es solo de la pantalla. En el celular, una etapa por
 * vez con pestañas y «Cargar auto» fijo abajo.
 */
export function PantallaMostrador(props: { estado: Estado; hacer: Hacer; local: LocalId; /** El de `Secciones`, que no se pierde al ir a otra (QA total, S4). */ borrador?: BorradorAuto }) {
  const { estado, hacer, local } = props;
  const escritorio = useEsEscritorio();
  const propio = useBorradorAuto(estado);
  const borrador = props.borrador ?? propio;
  const { porHora } = leerRuta(useHash());
  const { vista, abrir, cerrar } = useHojaDelAuto(estado);
  const [cargando, setCargando] = useState(false);
  const [elegido, setElegido] = useState<Paso>("lavando");

  const autos: Record<Paso, Lavado[]> = {
    esperando: esperandoEn(estado, local),
    lavando: ordenarPorSalida(lavandoEn(estado, local)),
    secado: ordenarPorSalida(secadoEn(estado, local)),
    retirar: paraRetirar(estado, local),
  };
  const cupos = cuposDe(estado, local);
  const llenos: Partial<Record<Paso, string>> = {
    ...(lugaresLibres(estado, local) === 0 ? { lavando: textoCupo(autos.lavando.length, cupos.lavando) } : {}),
    ...(secadoLibre(estado, local) === 0 ? { secado: textoCupo(autos.secado.length, cupos.secado) } : {}),
  };
  // En el celular, «En cola» se oculta vacía: si se vació con su pestaña elegida, se ve Lavando y ahí
  // se queda, aunque entre otro a la cola (la pantalla no cambia sola debajo del dedo).
  const hayCola = autos.esperando.length > 0;
  const [habiaCola, setHabiaCola] = useState(hayCola);
  if (habiaCola !== hayCola) {
    setHabiaCola(hayCola);
    if (!hayCola && elegido === "esperando") setElegido("lavando");
  }
  const paso = elegido === "esperando" && !hayCola ? "lavando" : elegido;

  const carril = (id: Paso, titulo: string) => (
    <Carril id={`paso-${id}`} titulo={titulo} cuenta={autos[id].length} lleno={llenos[id]} marco={escritorio}>
      {autos[id].map((l) => <TarjetaDelAuto key={l.id} lavado={l} estado={estado} hacer={hacer} abrir={abrir} />)}
    </Carril>
  );
  const TITULO: Record<Paso, string> = { esperando: "En cola", lavando: "Lavando", secado: "Secado", retirar: "Listos" };
  const abrirCarga = () => setCargando(true);

  return (
    <div className="mx-auto flex max-w-[90rem] flex-col gap-6 max-lg:min-h-full max-lg:gap-2.5 bajita:gap-4">
      <header className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 max-lg:-mt-2 max-lg:min-h-0">
        <h1 className="titulo-pantalla max-lg:sr-only">Inicio</h1>
        <div className="max-lg:-mx-1.5">
          <Opciones nombre="vista-inicio" rotulo="Ver autos" opciones={VISTAS} valor={porHora ? "hora" : "etapa"} alCambiar={(v) => irAlHash(hashDe("mostrador", v === "hora"))} />
        </div>
        {escritorio ? <BotonCargar aMedias={borrador.aMedias} abrir={abrirCarga} /> : null}
      </header>
      {porHora ? (
        <ListaSalidas estado={estado} local={local} hacer={hacer} abrir={abrir} />
      ) : escritorio ? (
        // Siempre las cuatro: si «En cola» apareciera y se fuera, las tarjetas se correrían debajo del dedo.
        <div className="grid grid-cols-2 items-start gap-5 xl:grid-cols-4">
          {carril("esperando", TITULO.esperando)}
          {carril("lavando", TITULO.lavando)}
          {carril("secado", TITULO.secado)}
          {carril("retirar", TITULO.retirar)}
        </div>
      ) : (
        <>
          <PestanasMostrador
            paso={paso}
            elegir={setElegido}
            cuentas={{ esperando: autos.esperando.length, lavando: autos.lavando.length, secado: autos.secado.length, retirar: autos.retirar.length }}
          />
          {carril(paso, TITULO[paso])}
        </>
      )}
      {escritorio ? null : <CargarAbajo aMedias={borrador.aMedias} abrir={abrirCarga} />}
      <HojaCarga abierta={cargando} cerrar={() => setCargando(false)} primerCampo={borrador.primerCampo}>
        <FormularioAuto
          estado={estado}
          hacer={hacer}
          local={local}
          borrador={borrador}
          alCargar={(esperando) => {
            setCargando(false);
            setElegido(esperando ? "esperando" : "lavando");
          }}
        />
      </HojaCarga>
      <HojaDelAuto estado={estado} hacer={hacer} vista={vista} ir={abrir} cerrar={cerrar} />
    </div>
  );
}
