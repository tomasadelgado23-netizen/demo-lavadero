import type { MouseEvent, ReactNode } from "react";
import type { Movimiento } from "@/lib/consultas";
import { diaCorto, diasEntre, hora, pesos } from "@/lib/formato";
import { nombreMedio } from "@/lib/negocio";
import type { Lavado } from "@/lib/tipos";
import { Chapa } from "./Chapa";
import { CobrarAuto } from "./CobrarAuto";
import type { AlCobrar } from "./MediosDePago";
import { MenuDeFila } from "./MenuDeFila";

/**
 * Una fila de Caja (S9). En la computadora, columnas: patente, qué es, el dato de
 * al lado, monto y acción. `debajo`: una segunda línea chica. En el celular, los tres primeros se apilan a la izquierda.
 */
export function Fila(props: { patente?: string; texto?: string; debajo?: string; titulo?: string; dato?: ReactNode; monto: string; accion: ReactNode }) {
  const { patente, texto, debajo, titulo, dato, monto, accion } = props;
  return (
    <div className="grid min-h-13.5 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 py-1.5 lg:grid-cols-[7rem_minmax(0,1fr)_minmax(0,16rem)_8rem_6.5rem] lg:gap-x-4">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 lg:contents">
        <span className={patente ? "flex" : "max-lg:hidden"}>{patente ? <Chapa patente={patente} chica /> : null}</span>
        <span className="min-w-0 wrap-break-word max-lg:empty:hidden lg:truncate" title={titulo}>
          {texto}
          {debajo ? <span className="block text-sm text-tinta-suave lg:truncate"> {debajo}</span> : null}
        </span>
        <span className="min-w-0 max-lg:basis-full max-lg:text-sm max-lg:empty:hidden">{dato}</span>
      </div>
      <span className="text-right font-medium tabular-nums">{monto}</span>
      <div className="flex justify-end">{accion}</div>
    </div>
  );
}

/** Un auto que falta cobrar, con el día solo si quedó de otro (QA final, S1): «Cobrar» abre el total y los medios en el lugar (S5, dos toques). */
export function FilaPendiente(props: {
  lavado: Lavado;
  ahora: number;
  trabajo: string;
  /** El precio de lista, para volver si se cargó a mano. */
  lista?: number;
  abierta: boolean;
  alAbrir: (ev: MouseEvent) => void;
  alCerrar: () => void;
  alCobrar: AlCobrar;
  cuentas: string[];
}) {
  const { lavado: l, ahora, trabajo, lista = l.importe, abierta, alAbrir, alCerrar, alCobrar, cuentas } = props;
  const grupo = `medios-${l.id}`;
  const termino = l.listo ?? 0;
  return (
    <li onKeyDown={(e) => e.key === "Escape" && abierta && alCerrar()}>
      <Fila
        patente={l.patente}
        texto={l.modelo}
        titulo={`${trabajo}, listo ${hora(termino)}`}
        dato={diasEntre(termino, ahora) === 0 ? null : <span className="text-ambar-texto">{`Desde el ${diaCorto(termino)}`}</span>}
        monto={pesos(l.importe)}
        accion={
          <button
            type="button"
            onClick={alAbrir}
            aria-expanded={abierta}
            aria-controls={grupo}
            aria-label={`${abierta ? "Cerrar" : "Cobrar"} ${l.patente}`}
            className="boton boton-secundario min-h-11 min-w-22 px-3 lg:w-full"
          >
            {abierta ? "Cerrar" : "Cobrar"}
          </button>
        }
      />
      {abierta ? (
        <div ref={(el) => {
          el?.scrollIntoView({ block: "nearest" });
        }} className="pt-1 pb-3">
          <CobrarAuto id={grupo} lavado={l} lista={lista} alCobrar={alCobrar} cuentas={cuentas} />
        </div>
      ) : null}
    </li>
  );
}

/** Un cobro de hoy. «Deshacer» lo devuelve a «Falta cobrar» (se tocó el medio equivocado). */
export function FilaCobro({ mov, trabajo, deshacer }: { mov: Extract<Movimiento, { tipo: "cobro" }>; trabajo: string; deshacer: () => void }) {
  const { lavado: l } = mov;
  const medio = nombreMedio(l.cobro?.medio ?? "efectivo");
  return (
    <li>
      <Fila
        patente={l.patente}
        texto={l.modelo}
        titulo={`${trabajo}, cobrado ${hora(mov.hora)}`}
        dato={<span className="text-tinta-suave">{l.cobro?.cuenta ? `${medio} a ${l.cobro.cuenta}` : medio}</span>}
        monto={pesos(mov.monto)}
        accion={<MenuDeFila rotulo={`Opciones de ${l.patente}`} opciones={[{ texto: "Deshacer", hacer: deshacer }]} />}
      />
    </li>
  );
}
