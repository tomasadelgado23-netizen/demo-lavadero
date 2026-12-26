import { useState, type MouseEvent } from "react";
import { pedir, probar } from "@/lib/comandos";
import { enlaceParaMandar } from "@/lib/consultas";
import { diaDeDetailing, textoDias, textoIngreso } from "@/lib/detailing";
import { pesos } from "@/lib/formato";
import { trabajoDe } from "@/lib/negocio";
import type { Estado, Lavado } from "@/lib/tipos";
import { toques } from "@/lib/toques";
import { TARJETA } from "./Carril";
import { SalidaDelAuto } from "./Semaforo";
import { ChapaYModelo } from "./Chapa";
import type { Hacer } from "./tipos-app";
import { PanelAvisar } from "./PanelAvisar";
import { AccionesDelAuto } from "./AccionesDelAuto";

/**
 * Un auto de detailing (reunión 16/12, S3): fecha de ingreso y en qué día va
 * (el día que entró es el día 1). Adentro, «Listo» pregunta si se avisa al
 * cliente, como en Lavando (S2). Con `puesto`, está esperando cupo: no lleva acción.
 */
export function TarjetaDetailing({ lavado, estado, hacer, puesto }: { lavado: Lavado; estado: Estado; hacer: Hacer; puesto?: number }) {
  const [abierto, setAbierto] = useState(false);
  const esperando = puesto !== undefined;
  const dia = diaDeDetailing(lavado, estado.ahora);

  const avisar = (ev: MouseEvent) => {
    if (!toques.accion(ev.timeStamp)) return;
    const pedido = pedir("marcarListo", { lavadoId: lavado.id, avisar: true });
    const r = probar(estado, pedido);
    hacer(pedido, {
      texto: `${lavado.patente} listo. Mandale el aviso desde WhatsApp.`,
      enlace: r.ok ? enlaceParaMandar(r.estado, lavado.local, lavado.clienteId) : null,
    });
  };
  const sinAvisar = (ev: MouseEvent) => {
    if (toques.accion(ev.timeStamp)) hacer({ tipo: "marcarListo", datos: { lavadoId: lavado.id, avisar: false } }, { texto: `${lavado.patente} listo, sin avisar al cliente.` });
  };
  /** «Todavía no» aparece donde estaba «Listo»: el segundo toque no cuenta (QA final, S4). */
  const preguntar = (ev: MouseEvent, si: boolean) => {
    if (toques.abrir(ev.timeStamp)) setAbierto(si);
  };

  return (
    <li className={TARJETA} onKeyDown={(e) => e.key === "Escape" && setAbierto(false)}>
      <div className="flex flex-wrap items-center gap-2">
        <ChapaYModelo patente={lavado.patente} modelo={lavado.modelo} />
        {esperando ? (
          <span className="ml-auto text-sm font-medium whitespace-nowrap text-tinta-suave">
            {puesto === 0 ? "Entra en el próximo lugar" : `${puesto + 1}.º en la fila`}
          </span>
        ) : abierto ? (
          <button type="button" onClick={(ev) => preguntar(ev, false)} className="boton ml-auto min-h-11 text-tinta-suave shadow-[inset_0_0_0_1px_var(--borde)] hover:bg-hundido">
            Todavía no
          </button>
        ) : (
          <button type="button" onClick={(ev) => preguntar(ev, true)} aria-label={`Listo, ${lavado.patente}`} className="boton boton-listo ml-auto min-h-11 min-w-21 text-lg">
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
        <span className="mt-1 block empty:hidden"><SalidaDelAuto lavado={lavado} estado={estado} /></span>
      </p>
      {abierto ? <PanelAvisar patente={lavado.patente} avisar={avisar} sinAvisar={sinAvisar} /> : <AccionesDelAuto lavado={lavado} estado={estado} hacer={hacer} />}
    </li>
  );
}
