import type { MouseEvent } from "react";
import { renglonParaRetirar } from "@/lib/consultas";
import { hora, pesos } from "@/lib/formato";
import { trabajoDe } from "@/lib/negocio";
import type { Estado, Lavado } from "@/lib/tipos";
import { Salida, TARJETA } from "./Carril";
import { ChapaYModelo } from "./Chapa";
import { MediosDePago, type AlCobrar } from "./MediosDePago";

/**
 * Un auto que espera lugar (S13). No lleva acción: entra solo apenas se libera
 * un lugar, primero el que se retira antes (S5). `puesto` es 0 para el próximo.
 */
export function AutoEsperando({ lavado, estado, puesto }: { lavado: Lavado; estado: Estado; puesto: number }) {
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
        <span className="block text-tinta-suave tabular-nums empty:hidden"><Salida lavado={lavado} ahora={estado.ahora} /></span>
      </p>
    </li>
  );
}

/** Un auto listo (avisado o no), hasta que se cobra: «Cobrar» abre los medios (igual que «Falta cobrar» en Caja). */
export function AutoParaRetirar(props: {
  lavado: Lavado;
  estado: Estado;
  abierta: boolean;
  alAbrir: (ev: MouseEvent) => void;
  alCerrar: () => void;
  alCobrar: AlCobrar;
  /** Las cuentas de las transferencias (S7). */
  cuentas?: string[];
}) {
  const { lavado: l, estado, abierta, alAbrir, alCerrar, alCobrar, cuentas } = props;
  const grupo = `medios-${l.id}`;
  return (
    <li className={TARJETA} onKeyDown={(e) => e.key === "Escape" && abierta && alCerrar()}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <ChapaYModelo patente={l.patente} modelo={l.modelo} />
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
          {pesos(l.importe)} · {renglonParaRetirar(l)}
        </span>
      </p>
      {abierta ? (
        // Abajo de un carril largo, los medios quedarían fuera de la vista: se acercan solos.
        <div ref={(el) => el?.scrollIntoView({ block: "nearest" })} className="grid gap-2 rounded-[10px] bg-hundido px-3 py-2.5 max-lg:scroll-mb-20">
          <p className="text-sm text-tinta-suave">
            ¿Cómo pagó el <span className="font-cartel text-base tracking-wide text-tinta">{l.patente}</span>? <span className="font-mono tabular-nums text-tinta">{pesos(l.importe)}</span>
          </p>
          <MediosDePago id={grupo} patente={l.patente} alCobrar={alCobrar} cuentas={cuentas} angosto />
        </div>
      ) : null}
    </li>
  );
}
