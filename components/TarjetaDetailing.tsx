import { useState } from "react";
import { marcarListo } from "@/lib/acciones";
import { enlaceParaMandar } from "@/lib/consultas";
import { diaDeDetailing, textoDias, textoIngreso } from "@/lib/detailing";
import { pesos } from "@/lib/formato";
import { trabajoDe } from "@/lib/negocio";
import type { Estado, Lavado } from "@/lib/tipos";
import { Salida, TARJETA } from "./Carril";
import { ChapaYModelo } from "./Chapa";
import type { Hacer } from "./Demo";

/**
 * Un auto de detailing (reunión 16/12, S3): fecha de ingreso y en qué día va
 * (el día que entró es el día 1). Adentro, «Listo» pregunta si se avisa al
 * cliente, como en Lavando (S2). Con `puesto`, está esperando cupo: no lleva acción.
 */
export function TarjetaDetailing({ lavado, estado, hacer, puesto }: { lavado: Lavado; estado: Estado; hacer: Hacer; puesto?: number }) {
  const [abierto, setAbierto] = useState(false);
  const esperando = puesto !== undefined;
  const dia = diaDeDetailing(lavado, estado.ahora);

  const avisar = () =>
    hacer((e) => marcarListo(e, lavado.id, true), {
      texto: `Aviso de listo para el ${lavado.patente}.`,
      persona: "cliente",
      enlace: enlaceParaMandar(marcarListo(estado, lavado.id, true), lavado.local, lavado.clienteId),
    });
  const sinAvisar = () => hacer((e) => marcarListo(e, lavado.id, false), { texto: `${lavado.patente} listo, sin avisar al cliente.` });

  return (
    <li className={TARJETA} onKeyDown={(e) => e.key === "Escape" && setAbierto(false)}>
      <div className="flex items-center gap-2">
        <ChapaYModelo patente={lavado.patente} modelo={lavado.modelo} />
        <span className="flex-1" />
        {esperando ? (
          <span className="text-sm font-medium whitespace-nowrap text-tinta-suave">
            {puesto === 0 ? "Entra en el próximo lugar" : `${puesto + 1}.º en la fila`}
          </span>
        ) : abierto ? (
          <button type="button" onClick={() => setAbierto(false)} className="boton min-h-11 text-tinta-suave shadow-[inset_0_0_0_1px_var(--borde)] hover:bg-hundido">
            Todavía no
          </button>
        ) : (
          <button type="button" onClick={() => setAbierto(true)} aria-label={`Listo, ${lavado.patente}`} className="boton boton-listo min-h-11 min-w-21 text-lg">
            Listo
          </button>
        )}
      </div>
      <p className="min-w-0 text-sm leading-snug">
        <span className="flex items-baseline gap-2">
          <span className="font-medium">{trabajoDe(estado, lavado)}</span>
          {/* Desde que entró al local, también si espera cupo: el cliente lo dejó ese día. */}
          <span className="ml-auto rounded-md bg-hundido px-1.5 py-0.5 font-medium whitespace-nowrap tabular-nums">{textoDias(dia)}</span>
        </span>
        <span className="text-tinta-suave tabular-nums">
          {pesos(lavado.importe)} · {textoIngreso(lavado)}
        </span>
        <span className="block text-tinta-suave tabular-nums empty:hidden"><Salida lavado={lavado} ahora={estado.ahora} /></span>
      </p>
      {abierto ? (
        <div role="group" aria-label="Avisar al cliente" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[10px] bg-hundido px-3 py-2.5">
          <p className="flex-[1_1_100%] text-sm font-medium">
            ¿Le avisamos por WhatsApp al cliente del <span className="font-cartel text-base tracking-wide">{lavado.patente}</span>?
          </p>
          <button type="button" autoFocus onClick={avisar} className="boton boton-principal min-h-10 px-4 whitespace-nowrap">
            Listo y avisar
          </button>
          <button type="button" onClick={sinAvisar} className="boton boton-secundario min-h-10 px-4 whitespace-nowrap">
            Listo sin avisar
          </button>
        </div>
      ) : null}
    </li>
  );
}
