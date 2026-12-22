import { useState } from "react";
import { paraRetirar } from "@/lib/consultas";
import { cuentasDe } from "@/lib/cuentas";
import { SERVICIO_DETAILING, detailingEn, esperandoDetailing } from "@/lib/detailing";
import { cuposDe, textoCupo } from "@/lib/etapas";
import { nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { AutoParaRetirar } from "./AutosQueSalen";
import { BotonEntra } from "./CabeceraMostrador";
import { Carril } from "./Carril";
import type { Hacer } from "./tipos-app";
import { FormularioAuto } from "./FormularioAuto";
import { HojaCarga } from "./HojaCarga";
import { TarjetaDetailing } from "./TarjetaDetailing";
import { useBorradorAuto } from "./usarBorradorAuto";
import { useCobro } from "./usarCobro";

/**
 * Detailing (reunión 16/12, S3): pestaña aparte porque un auto puede quedarse
 * de 1 a 3 días. Su cupo (Ajustes → Cupos, 1 por defecto); con el cupo lleno el
 * auto espera acá y entra solo cuando se libera, primero el que se retira
 * antes. Cada auto dice cuándo entró y en qué día va. Al cierre del día no se
 * termina. Al tocar «Listo» queda para retirar, acá y en Inicio, y se cobra
 * como cualquier lavado.
 */
export function PantallaDetailing(props: { estado: Estado; hacer: Hacer; local: LocalId }) {
  const { estado, hacer, local } = props;
  const borrador = useBorradorAuto(estado, SERVICIO_DETAILING);
  const cobro = useCobro(hacer, true);
  const [abierta, setAbierta] = useState(false);

  const adentro = detailingEn(estado, local);
  const esperan = esperandoDetailing(estado, local);
  const retirar = paraRetirar(estado, local).filter((l) => l.detailing);
  const cupo = cuposDe(estado, local).detailing;
  const cuentas = cuentasDe(estado);

  return (
    <div className="mx-auto flex max-w-[90rem] flex-col gap-3.5 lg:h-full">
      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h2 className="titulo-pantalla">Detailing en {nombreLocal(local)}</h2>
          <p className="text-sm text-tinta-suave tabular-nums">
            {textoCupo(adentro.length, cupo)} {cupo === 1 ? "lugar ocupado" : "lugares ocupados"} · puede quedarse varios días
          </p>
        </div>
        <div className="ml-auto max-sm:w-full">
          <BotonEntra aMedias={borrador.aMedias} abrir={() => setAbierta(true)} ancho />
        </div>
      </header>

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-3">
        <Carril id="detailing-adentro" titulo="En detailing" cuenta={adentro.length} cupo={cupo}
          detalle={adentro.length ? "el más viejo arriba" : ""}
          vacio="No hay autos en detailing. Tocá «Entra un auto» para cargar uno.">
          {adentro.map((l) => <TarjetaDetailing key={l.id} lavado={l} estado={estado} hacer={hacer} />)}
        </Carril>
        <Carril id="detailing-esperando" titulo="Esperando" cuenta={esperan.length}
          detalle={esperan.length ? "entra antes el que sale antes" : ""}
          vacio="Nadie espera. Si el cupo está lleno, el que cargues queda acá.">
          {esperan.map((l, i) => <TarjetaDetailing key={l.id} lavado={l} estado={estado} hacer={hacer} puesto={i} />)}
        </Carril>
        <Carril id="detailing-retirar" titulo="Para retirar" cuenta={retirar.length}
          vacio="Cuando toques Listo, el auto espera acá (y en Inicio) hasta que lo cobres.">
          {retirar.map((l) => (
            <AutoParaRetirar key={l.id} lavado={l} estado={estado} abierta={cobro.abierta === l.id}
              alAbrir={(ev) => cobro.abrir(ev, l.id)} alCerrar={cobro.cerrar} alCobrar={(ev, m, c) => cobro.cobrarUno(ev, l, m, c)} cuentas={cuentas} hacer={hacer} />
          ))}
        </Carril>
      </div>

      <HojaCarga abierta={abierta} cerrar={() => setAbierta(false)} local={local} primerCampo={borrador.primerCampo}
        titulo={<>Entra un auto <span className="font-medium text-tinta-tenue">a detailing</span></>}>
        <FormularioAuto estado={estado} hacer={hacer} local={local} borrador={borrador} alCargar={() => setAbierta(false)} />
      </HojaCarga>
    </div>
  );
}
