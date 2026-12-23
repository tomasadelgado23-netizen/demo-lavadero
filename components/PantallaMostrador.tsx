import { useState } from "react";
import { paraRetirar, porCobrarDe } from "@/lib/consultas";
import { cuentasDe } from "@/lib/cuentas";
import { cuposDe, secadoEn } from "@/lib/etapas";
import { pesos } from "@/lib/formato";
import { esperandoEn, lavandoEn, lugaresLibres } from "@/lib/lugares";
import { nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { AutoAdentro } from "./AutoAdentro";
import { AutoEsperando, AutoParaRetirar } from "./AutosQueSalen";
import { BotonEntra, CabeceraMostrador } from "./CabeceraMostrador";
import { Carril } from "./Carril";
import type { Hacer } from "./tipos-app";
import { FormularioAuto } from "./FormularioAuto";
import { AvisoSalida, FranjaSalidas } from "./FranjaSalidas";
import { HojaCarga } from "./HojaCarga";
import { ListaSalidas } from "./ListaSalidas";
import { Opciones } from "./Opciones";
import { PestanasMostrador, type Paso } from "./PestanasMostrador";
import { useBorradorAuto } from "./usarBorradorAuto";
import { useCobro } from "./usarCobro";
import { useEsEscritorio } from "./usarEscritorio";

type Vista = "tablero" | "salida";
const VISTAS = [
  { valor: "tablero", texto: "Por etapa" },
  { valor: "salida", texto: "Por hora de salida" },
] as const;

/**
 * El tablero del día (S12, opción 2; S13): Esperando → Lavando → Secado → Para
 * retirar (reunión 16/12, S1), el más viejo arriba en cada paso, cada etapa con
 * su cupo (S4), y la carga en una hoja aparte. «Por hora de salida» ordena los
 * que siguen adentro por la hora en que los retiran (S5). Arriba, el aviso de
 * la salida que se viene encima y la franja «Próximas salidas» (hora de salida,
 * la «franja simple»). En el celular, un paso por vez con pestañas y «Entra un
 * auto» fijo abajo.
 */
export function PantallaMostrador(props: { estado: Estado; hacer: Hacer; local: LocalId }) {
  const { estado, hacer, local } = props;
  const escritorio = useEsEscritorio();
  const borrador = useBorradorAuto(estado);
  const cobro = useCobro(hacer, true);
  const [abierta, setAbierta] = useState(false);
  const [paso, setPaso] = useState<Paso>("lavando");
  const [vista, setVista] = useState<Vista>("tablero");

  const esperan = esperandoEn(estado, local);
  const adentro = lavandoEn(estado, local);
  const secando = secadoEn(estado, local);
  const retirar = paraRetirar(estado, local);
  const libres = lugaresLibres(estado, local);
  const cupos = cuposDe(estado, local);
  const cuentas = cuentasDe(estado);

  const abrir = (patente = "") => {
    if (patente.trim()) borrador.escribirPatente(patente);
    setAbierta(true);
  };
  const alCargar = (esperando: boolean) => {
    setAbierta(false);
    setVista("tablero");
    setPaso(esperando ? "esperando" : "lavando");
  };

  const carriles = {
    esperando: (
      <Carril key="esperando" id="paso-esperando" titulo="Esperando" cuenta={esperan.length} marco={escritorio} sigue
        detalle={esperan.length ? "entra antes el que sale antes" : ""}
        vacio={libres > 0 ? `Nadie espera. ${libres === 1 ? "Queda 1 lugar libre." : `Quedan ${libres} lugares libres.`}` : "Nadie espera. El próximo que cargues queda acá."}>
        {esperan.map((l, i) => <AutoEsperando key={l.id} lavado={l} estado={estado} puesto={i} hacer={hacer} />)}
      </Carril>
    ),
    lavando: (
      <Carril key="lavando" id="paso-lavando" titulo="Lavando" cuenta={adentro.length} cupo={cupos.lavando} marco={escritorio} sigue
        detalle={adentro.length ? "el más viejo arriba" : ""}
        vacio="No hay autos adentro. Tocá «Entra un auto» para cargar uno.">
        {adentro.map((l) => <AutoAdentro key={l.id} lavado={l} estado={estado} hacer={hacer} />)}
      </Carril>
    ),
    secado: (
      <Carril key="secado" id="paso-secado" titulo="Secado" cuenta={secando.length} cupo={cupos.secado} marco={escritorio} sigue
        detalle={secando.length ? "el más viejo arriba" : ""}
        vacio="Nadie en secado. «A secado» libera el lugar de lavado.">
        {secando.map((l) => <AutoAdentro key={l.id} lavado={l} estado={estado} hacer={hacer} />)}
      </Carril>
    ),
    retirar: (
      <Carril key="retirar" id="paso-retirar" titulo="Para retirar" cuenta={retirar.length} marco={escritorio}
        detalle={retirar.length ? `${pesos(porCobrarDe(estado, local).total)} por cobrar` : ""}
        vacio="Cuando toques Listo, el auto espera acá hasta que lo cobres.">
        {retirar.map((l) => (
          <AutoParaRetirar key={l.id} lavado={l} estado={estado} abierta={cobro.abierta === l.id}
            alAbrir={(ev) => cobro.abrir(ev, l.id)} alCerrar={cobro.cerrar} alCobrar={(ev, m, c) => cobro.cobrarUno(ev, l, m, c)} cuentas={cuentas} hacer={hacer} />
        ))}
      </Carril>
    ),
  };

  return (
    // En la computadora cada columna crece con sus autos y baja la página entera (reunión en Alvear); en el celular baja la página y «Entra un auto» queda pegado abajo.
    <div className="mx-auto flex max-w-[90rem] flex-col gap-3.5 max-lg:min-h-full max-lg:gap-3">
      <CabeceraMostrador estado={estado} local={local} aMedias={borrador.aMedias} abrir={abrir} escritorio={escritorio} />
      <AvisoSalida estado={estado} local={local} hacer={hacer} verTodas={() => setVista("salida")} />
      {vista === "tablero" ? <FranjaSalidas estado={estado} local={local} verTodas={() => setVista("salida")} /> : null}
      <div className="shrink-0 lg:w-96">
        <Opciones nombre="vista-mostrador" rotulo="Cómo ver los autos" opciones={VISTAS} valor={vista} alCambiar={setVista} />
      </div>
      {vista === "salida" ? (
        <>
          <ListaSalidas estado={estado} local={local} />
          {escritorio ? null : (
            <div className="sticky -bottom-5 -mx-4 -mb-5 shrink-0 border-t border-borde bg-fondo px-4 py-2">
              <BotonEntra aMedias={borrador.aMedias} abrir={() => abrir()} ancho />
            </div>
          )}
        </>
      ) : escritorio ? (
        <div className="grid grid-cols-4 items-start gap-3">
          {carriles.esperando}
          {carriles.lavando}
          {carriles.secado}
          {carriles.retirar}
        </div>
      ) : (
        <>
          <PestanasMostrador
            paso={paso}
            elegir={setPaso}
            cuentas={{ esperando: esperan.length, lavando: adentro.length, secado: secando.length, retirar: retirar.length }}
            cupos={{ lavando: cupos.lavando, secado: cupos.secado }}
          />
          {carriles[paso]}
          {/* Pegado al borde de abajo de `main`: el tope negativo es su relleno (py-5), así no asoman tarjetas debajo. */}
          <div className="sticky -bottom-5 -mx-4 -mb-5 shrink-0 border-t border-borde bg-fondo px-4 py-2">
            <BotonEntra aMedias={borrador.aMedias} abrir={() => abrir()} ancho />
          </div>
        </>
      )}
      <HojaCarga abierta={abierta} cerrar={() => setAbierta(false)} lugar={nombreLocal(estado, local)} primerCampo={borrador.primerCampo}>
        <FormularioAuto estado={estado} hacer={hacer} local={local} borrador={borrador} alCargar={alCargar} />
      </HojaCarga>
    </div>
  );
}
