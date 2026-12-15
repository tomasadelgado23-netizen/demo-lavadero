import { useState } from "react";
import { paraRetirar, porCobrarDe } from "@/lib/consultas";
import { pesos } from "@/lib/formato";
import { esperandoEn, lavandoEn, lugaresLibres } from "@/lib/lugares";
import type { Estado, LocalId } from "@/lib/tipos";
import { AutoAdentro } from "./AutoAdentro";
import { AutoEsperando, AutoParaRetirar } from "./AutosQueSalen";
import { BotonEntra, CabeceraMostrador } from "./CabeceraMostrador";
import { Carril } from "./Carril";
import type { Hacer } from "./Demo";
import { FormularioAuto } from "./FormularioAuto";
import { HojaCarga } from "./HojaCarga";
import { PestanasMostrador, type Paso } from "./PestanasMostrador";
import { useBorradorAuto } from "./usarBorradorAuto";
import { useCobro } from "./usarCobro";
import { useEsEscritorio } from "./usarEscritorio";

/**
 * El tablero del día (S12, opción 2; S13): Esperando → Lavando → Para retirar,
 * el más viejo arriba en cada paso, y la carga en una hoja aparte. En el
 * celular, un paso por vez con pestañas y «Entra un auto» fijo abajo.
 */
export function PantallaMostrador(props: { estado: Estado; hacer: Hacer; local: LocalId }) {
  const { estado, hacer, local } = props;
  const escritorio = useEsEscritorio();
  const borrador = useBorradorAuto(estado);
  const cobro = useCobro(hacer, true);
  const [abierta, setAbierta] = useState(false);
  const [paso, setPaso] = useState<Paso>("lavando");

  const esperan = esperandoEn(estado, local);
  const adentro = lavandoEn(estado, local);
  const retirar = paraRetirar(estado, local);
  const libres = lugaresLibres(estado, local);

  const abrir = (patente = "") => {
    if (patente.trim()) borrador.escribirPatente(patente);
    setAbierta(true);
  };
  const alCargar = (esperando: boolean) => {
    setAbierta(false);
    setPaso(esperando ? "esperando" : "lavando");
  };

  const carriles = {
    esperando: (
      <Carril key="esperando" id="paso-esperando" titulo="Esperando" cuenta={esperan.length} marco={escritorio} sigue
        detalle={esperan.length ? "entran por orden de llegada" : ""}
        vacio={libres > 0 ? `Nadie espera. ${libres === 1 ? "Queda 1 lugar libre." : `Quedan ${libres} lugares libres.`}` : "Nadie espera. El próximo que cargues queda acá."}>
        {esperan.map((l, i) => <AutoEsperando key={l.id} lavado={l} estado={estado} puesto={i} />)}
      </Carril>
    ),
    lavando: (
      <Carril key="lavando" id="paso-lavando" titulo="Lavando" cuenta={adentro.length} marco={escritorio} sigue
        detalle={adentro.length ? "el más viejo arriba" : ""}
        vacio="No hay autos adentro. Tocá «Entra un auto» para cargar uno.">
        {adentro.map((l) => <AutoAdentro key={l.id} lavado={l} estado={estado} hacer={hacer} />)}
      </Carril>
    ),
    retirar: (
      <Carril key="retirar" id="paso-retirar" titulo="Para retirar" cuenta={retirar.length} marco={escritorio}
        detalle={retirar.length ? `${pesos(porCobrarDe(estado, local).total)} por cobrar` : ""}
        vacio="Cuando toques Listo, el auto espera acá hasta que lo cobres.">
        {retirar.map((l) => (
          <AutoParaRetirar key={l.id} lavado={l} estado={estado} abierta={cobro.abierta === l.id}
            alAbrir={(ev) => cobro.abrir(ev, l.id)} alCerrar={cobro.cerrar} alCobrar={(ev, m) => cobro.cobrarUno(ev, l, m)} />
        ))}
      </Carril>
    ),
  };

  return (
    // En la computadora todo entra sin bajar y cada carril se desplaza solo; en el celular baja la página y «Entra un auto» queda pegado abajo.
    <div className="mx-auto flex max-w-[90rem] flex-col gap-3.5 max-lg:min-h-full max-lg:gap-3 lg:h-full">
      <CabeceraMostrador estado={estado} local={local} aMedias={borrador.aMedias} abrir={abrir} escritorio={escritorio} />
      {escritorio ? (
        <div className="grid min-h-0 flex-1 grid-cols-3 gap-3">
          {carriles.esperando}
          {carriles.lavando}
          {carriles.retirar}
        </div>
      ) : (
        <>
          <PestanasMostrador paso={paso} elegir={setPaso} cuentas={{ esperando: esperan.length, lavando: adentro.length, retirar: retirar.length }} />
          {carriles[paso]}
          <div className="sticky bottom-0 -mx-4 -mb-5 shrink-0 border-t border-borde bg-fondo px-4 py-2">
            <BotonEntra aMedias={borrador.aMedias} abrir={() => abrir()} ancho />
          </div>
        </>
      )}
      <HojaCarga abierta={abierta} cerrar={() => setAbierta(false)} local={local} primerCampo={borrador.primerCampo}>
        <FormularioAuto estado={estado} hacer={hacer} local={local} borrador={borrador} alCargar={alCargar} />
      </HojaCarga>
    </div>
  );
}
