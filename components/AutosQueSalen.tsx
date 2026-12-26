import type { MouseEvent } from "react";
import { NOTA_PROMO_NUEVOS, promoNoAplicada, renglonParaRetirar } from "@/lib/consultas";
import { hora, pesos } from "@/lib/formato";
import { trabajoDe } from "@/lib/negocio";
import type { Estado, Lavado } from "@/lib/tipos";
import { TARJETA } from "./Carril";
import { SalidaDelAuto } from "./Semaforo";
import { ChapaYModelo } from "./Chapa";
import { AccionesDelAuto } from "./AccionesDelAuto";
import { MediosDePago, type AlCobrar } from "./MediosDePago";
import type { Hacer } from "./tipos-app";

/**
 * Un auto que espera lugar (S13). Entra solo apenas se libera un lugar, primero
 * el que se retira antes (S5). `puesto` es 0 para el próximo. Su única acción es
 * «⋯ Corregir», para anularlo si el cliente se fue (QA 23/12, S2).
 */
export function AutoEsperando({ lavado, estado, puesto, hacer }: { lavado: Lavado; estado: Estado; puesto: number; hacer: Hacer }) {
  return (
    <li className={TARJETA}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <ChapaYModelo patente={lavado.patente} modelo={lavado.modelo} />
        <span className="ml-auto text-sm font-medium whitespace-nowrap text-tinta-suave">
          {puesto === 0 ? "Entra en el próximo lugar" : `${puesto + 1}.º en la fila`}
        </span>
      </div>
      <p className="text-sm leading-snug">
        <span className="block font-medium">{trabajoDe(estado, lavado)}</span>
        <span className="text-tinta-suave tabular-nums">{pesos(lavado.importe)} · llegó {hora(lavado.entro)}</span>
        <span className="mt-1 block empty:hidden"><SalidaDelAuto lavado={lavado} estado={estado} /></span>
      </p>
      <AccionesDelAuto lavado={lavado} estado={estado} hacer={hacer} />
    </li>
  );
}

/**
 * Un auto listo (avisado o no), hasta que se cobra: «Cobrar» abre los medios
 * (igual que «Falta cobrar» en Caja). Cerrado, «⋯» lo vuelve a la etapa
 * anterior o lo anula (QA 23/12, S2). Si la promo del día no le tocó porque
 * se cargó antes, el cobro lo aclara (S6).
 */
export function AutoParaRetirar(props: {
  lavado: Lavado;
  estado: Estado;
  abierta: boolean;
  alAbrir: (ev: MouseEvent) => void;
  alCerrar: () => void;
  alCobrar: AlCobrar;
  /** Las cuentas de las transferencias (S7): `cuentasDe(estado)`. */
  cuentas: string[];
  hacer: Hacer;
}) {
  const { lavado: l, estado, abierta, alAbrir, alCerrar, alCobrar, cuentas, hacer } = props;
  const grupo = `medios-${l.id}`;
  return (
    <li className={TARJETA} onKeyDown={(e) => e.key === "Escape" && abierta && alCerrar()}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1 basis-28"><ChapaYModelo patente={l.patente} modelo={l.modelo} /></div>
        <button
          type="button"
          onClick={alAbrir}
          aria-expanded={abierta}
          aria-controls={grupo}
          aria-label={`${abierta ? "Cerrar" : "Cobrar"} ${l.patente}`}
          className={`boton ml-auto min-h-11 min-w-21 px-4 ${abierta ? "text-tinta-suave shadow-[inset_0_0_0_1px_var(--borde)] hover:bg-hundido" : "boton-secundario"}`}
        >
          {abierta ? "Cerrar" : "Cobrar"}
        </button>
      </div>
      <p className="text-sm leading-snug">
        <span className="block font-medium">{trabajoDe(estado, l)}</span>
        <span className="text-tinta-suave tabular-nums">
          {pesos(l.importe)} · {renglonParaRetirar(l, estado.ahora)}
        </span>
      </p>
      {abierta ? (
        // Abajo de un carril largo, los medios quedarían fuera de la vista: se acercan solos.
        <div ref={(el) => {
          el?.scrollIntoView({ block: "nearest" });
        }} className="grid gap-2 rounded-[10px] bg-hundido px-3 py-2.5 max-lg:scroll-mb-20">
          <p className="text-sm text-tinta-suave">
            ¿Cómo pagó el <span className="font-cartel text-base tracking-wide text-tinta">{l.patente}</span>? <span className="font-mono tabular-nums text-tinta">{pesos(l.importe)}</span>
          </p>
          {promoNoAplicada(estado, l) ? <p className="text-sm text-tinta-suave">{NOTA_PROMO_NUEVOS}</p> : null}
          <MediosDePago id={grupo} patente={l.patente} alCobrar={alCobrar} cuentas={cuentas} angosto />
        </div>
      ) : (
        <AccionesDelAuto lavado={l} estado={estado} hacer={hacer} />
      )}
    </li>
  );
}
