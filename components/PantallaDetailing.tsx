import { useState } from "react";
import { paraRetirar } from "@/lib/consultas";
import { SERVICIO_DETAILING, detailingEn, detailingLibre, esperandoDetailing } from "@/lib/detailing";
import { cuposDe, textoCupo } from "@/lib/etapas";
import { ordenarPorSalida } from "@/lib/tablero";
import type { Estado, Lavado, LocalId } from "@/lib/tipos";
import { BotonCargar, CargarAbajo } from "./CabeceraMostrador";
import { Carril } from "./Carril";
import type { Hacer } from "./tipos-app";
import { FormularioAuto } from "./FormularioAuto";
import { HojaCarga } from "./HojaCarga";
import { HojaDelAuto, useHojaDelAuto } from "./HojaDelAuto";
import { TarjetaDelAuto } from "./TarjetaDelAuto";
import { useBorradorAuto, type BorradorAuto } from "./usarBorradorAuto";
import { useEsEscritorio } from "./usarEscritorio";

/**
 * Detailing (S7), igual que Inicio: sección aparte porque un auto puede quedarse
 * de 1 a 3 días, con su propio cupo. Lleno, el auto espera acá y entra solo
 * cuando se libera. Al cierre del día no se termina. Listo, se cobra acá o en Inicio.
 */
export function PantallaDetailing(props: { estado: Estado; hacer: Hacer; local: LocalId; /** El de `Secciones`, que no se pierde al ir a otra (QA total, S4). */ borrador?: BorradorAuto }) {
  const { estado, hacer, local } = props;
  const escritorio = useEsEscritorio();
  const propio = useBorradorAuto(estado, SERVICIO_DETAILING);
  const borrador = props.borrador ?? propio;
  const { vista, abrir, cerrar } = useHojaDelAuto(estado);
  const [cargando, setCargando] = useState(false);

  const adentro = ordenarPorSalida(detailingEn(estado, local));
  const esperan = esperandoDetailing(estado, local);
  const listos = paraRetirar(estado, local).filter((l) => l.detailing);
  const lleno = detailingLibre(estado, local) === 0 ? textoCupo(adentro.length, cuposDe(estado, local).detailing) : null;
  const tarjetas = (lavados: Lavado[]) => lavados.map((l) => <TarjetaDelAuto key={l.id} lavado={l} estado={estado} hacer={hacer} abrir={abrir} />);
  const abrirCarga = () => setCargando(true);

  return (
    <div className="mx-auto flex max-w-[90rem] flex-col gap-6 max-lg:min-h-full max-lg:gap-4 bajita:gap-4">
      <header className="flex min-h-12 shrink-0 items-center gap-3 max-lg:min-h-0">
        <h1 className="titulo-pantalla">Detailing</h1>
        {escritorio ? <BotonCargar aMedias={borrador.aMedias} abrir={abrirCarga} /> : null}
      </header>
      <div className="grid gap-5 lg:grid-cols-3 lg:items-start">
        <Carril id="detailing-adentro" titulo="En detailing" cuenta={adentro.length} lleno={lleno}>{tarjetas(adentro)}</Carril>
        {esperan.length > 0 || escritorio ? <Carril id="detailing-esperando" titulo="En espera" cuenta={esperan.length}>{tarjetas(esperan)}</Carril> : null}
        <Carril id="detailing-retirar" titulo="Listos" cuenta={listos.length}>{tarjetas(listos)}</Carril>
      </div>
      {escritorio ? null : <CargarAbajo aMedias={borrador.aMedias} abrir={abrirCarga} />}
      <HojaCarga abierta={cargando} cerrar={() => setCargando(false)} primerCampo={borrador.primerCampo} ancha>
        <FormularioAuto estado={estado} hacer={hacer} local={local} borrador={borrador} alCargar={() => setCargando(false)} />
      </HojaCarga>
      <HojaDelAuto estado={estado} hacer={hacer} vista={vista} ir={abrir} cerrar={cerrar} />
    </div>
  );
}
