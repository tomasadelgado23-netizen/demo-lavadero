import { useState, type MouseEvent } from "react";
import { pedir, probar } from "@/lib/comandos";
import { enlaceParaMandar } from "@/lib/consultas";
import { textoIngreso } from "@/lib/detailing";
import { SIN_LUGAR_SECADO, avisoSecadoLleno } from "@/lib/etapas";
import { MINUTO, hora, inicioDelDia, pesos } from "@/lib/formato";
import { empezoA, estadoDe } from "@/lib/lugares";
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
 * Un auto en Lavando o en Secado. En Lavando ocupa su lugar hasta pasar a
 * secado (S16): ahí entra el que espera. Secar es obligatorio (reunión en
 * Alvear): en Lavando solo está «A secado» y «Listo» aparece en Secado. Con el
 * secado lleno, «A secado» avisa que no hay lugar y el auto sigue en Lavando
 * (reunión 16/12, S1). «Listo» pregunta si se avisa al cliente: hay clientes
 * que esperan en el local (S2). Un aviso al cliente equivocado no se borra.
 */
const minutosDesde = (ahora: number, desde: number) => {
  // La pantalla mira el reloj cada 15 s: un auto recién cargado puede tener una hora un poco posterior.
  const n = Math.max(0, Math.round((ahora - desde) / MINUTO));
  return n === 1 ? "1 minuto" : `${n} minutos`;
};

export function AutoAdentro({ lavado, estado, hacer }: { lavado: Lavado; estado: Estado; hacer: Hacer }) {
  const [abierto, setAbierto] = useState(false);
  const cliente = estado.clientes.find((c) => c.id === lavado.clienteId);
  if (!cliente) return null;
  const enSecado = estadoDe(lavado) === "secado";
  const secadoLleno = enSecado ? null : avisoSecadoLleno(estado, lavado.local);
  const empezo = empezoA(lavado);
  const desde = enSecado ? (lavado.secado ?? lavado.entro) : empezo;
  // «entró» es la llegada del auto; si esperó (en la cola o en Detailing), también desde cuándo se lava.
  const otroDia = inicioDelDia(lavado.entro) !== inicioDelDia(empezo);
  const llegada = otroDia ? textoIngreso(lavado) : `entró ${hora(lavado.entro)}`;
  const lavandoDesde = otroDia || hora(empezo) !== hora(lavado.entro) ? ` · lavando desde ${hora(empezo)}` : "";

  // El aviso se manda desde el WhatsApp del teléfono (S7): la confirmación lo abre con el texto escrito.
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
  /** El segundo toque le caería al auto que sube a este lugar (QA final, S3). */
  const aSecado = (ev: MouseEvent) => {
    if (toques.accion(ev.timeStamp)) hacer({ tipo: "pasarASecado", datos: { lavadoId: lavado.id } }, { texto: `${lavado.patente} pasó a secado.` });
  };

  return (
    <li className={TARJETA} onKeyDown={(e) => e.key === "Escape" && setAbierto(false)}>
      {/* En una columna angosta, el modelo baja abajo de la patente y el botón queda al lado (05); si ni así entra, baja a su propia fila. */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1 basis-28"><ChapaYModelo patente={lavado.patente} modelo={lavado.modelo} /></div>
        <div className="ml-auto flex flex-wrap justify-end gap-2">
          {abierto ? (
            <button key="todavia" type="button" onClick={(ev) => preguntar(ev, false)} className="boton min-h-11 text-tinta-suave shadow-[inset_0_0_0_1px_var(--borde)] hover:bg-hundido">
              Todavía no
            </button>
          ) : (
            <>
              {/* Reunión en Alvear: «es obligatorio secar los autos». En Lavando, solo «A secado»; «Listo», en Secado. */}
              {enSecado ? (
                <button key="listo" type="button" onClick={(ev) => preguntar(ev, true)} aria-label={`Listo, ${lavado.patente}`} className="boton boton-listo min-h-11 min-w-21 text-lg">
                  Listo
                </button>
              ) : (
                <button
                  key="secado"
                  type="button"
                  onClick={aSecado}
                  disabled={secadoLleno !== null}
                  title={secadoLleno ?? undefined}
                  aria-label={secadoLleno ? `${secadoLleno} ${lavado.patente}` : `A secado, ${lavado.patente}`}
                  className="boton boton-secundario min-h-11 px-3 whitespace-nowrap disabled:opacity-60"
                >
                  {secadoLleno ? SIN_LUGAR_SECADO : "A secado"}
                </button>
              )}
            </>
          )}
        </div>
      </div>
      <p className="min-w-0 text-sm leading-snug">
        <span className="block font-medium">{trabajoDe(estado, lavado)}</span>
        <span className="text-tinta-suave tabular-nums">
          {pesos(lavado.importe)} · {enSecado ? `a secado ${hora(desde)}` : `${llegada}${lavandoDesde}`}
          <span className="sr-only">, hace {minutosDesde(estado.ahora, desde)}</span>
        </span>
        <span className="mt-1 block empty:hidden"><SalidaDelAuto lavado={lavado} estado={estado} /></span>
        {cliente.nota ? (
          <span className="mt-1 flex w-fit items-center gap-1.5 rounded-md bg-ambar-suave px-2 py-0.5 text-ambar-texto">
            <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
            <span className="sr-only">Nota: </span>{cliente.nota}
          </span>
        ) : null}
      </p>
      {abierto ? <PanelAvisar patente={lavado.patente} avisar={avisar} sinAvisar={sinAvisar} /> : <AccionesDelAuto lavado={lavado} estado={estado} hacer={hacer} />}
    </li>
  );
}
