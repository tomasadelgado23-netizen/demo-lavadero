import type { MouseEvent } from "react";
import { etapaAnterior, vuelveALaCola } from "@/lib/acciones/anular";
import { conHoraDeRetiro } from "@/lib/acciones/cambiar-hora";
import { probar, type PedidoDe } from "@/lib/comandos";
import { pesos } from "@/lib/formato";
import { adicionalDe, servicioDe } from "@/lib/negocio";
import { detalleDeLlegada, enlaceDeDemora, horaDeSalida, textoDeLaHora } from "@/lib/tablero";
import { enlaceChat } from "@/lib/telefono";
import type { Estado, Lavado } from "@/lib/tipos";
import { toques } from "@/lib/toques";
import { Chapa } from "./Chapa";
import type { AbrirHoja } from "./HojaDelAuto";
import { BotonDelAuto } from "./TarjetaDelAuto";
import type { Hacer } from "./tipos-app";

/** Alineado con el texto de la hoja; en el celular su relleno es menor y se saldría de costado (QA total, S11). */
const QUIETO = "boton boton-quieto -mx-4.5 max-lg:-mx-4 max-lg:px-4 justify-start disabled:opacity-60";

/** Todo lo de un auto (S5): la hora, lo que sigue, el WhatsApp, lo cargado y las correcciones. */
export function DetalleDelAuto({ lavado: l, estado, hacer, ir }: { lavado: Lavado; estado: Estado; hacer: Hacer; ir: AbrirHoja }) {
  const { catalogo } = estado.locales[l.local];
  const cliente = estado.clientes.find((c) => c.id === l.clienteId);
  const demora = enlaceDeDemora(estado, l);
  const chat = demora ?? (cliente ? enlaceChat(cliente.telefono) : null);
  const semaforo = horaDeSalida(estado, l)?.semaforo;

  const aCola = vuelveALaCola(l);
  const destino = aCola ? "la espera" : etapaAnterior(l);
  const volver: PedidoDe<"volverEtapa"> = { tipo: "volverEtapa", datos: { lavadoId: l.id, ...(aCola ? { aCola } : {}) } };
  const prueba = destino ? probar(estado, volver) : null;
  // Con la etapa anterior llena, el botón dice cuál y no se toca.
  const noVuelve = prueba && !prueba.ok ? (prueba.errores.lavado ?? null) : null;
  const alVolver = (ev: MouseEvent) => {
    if (toques.accion(ev.timeStamp)) hacer(volver, { texto: `${l.patente} volvió a ${destino}.` });
  };

  const filas = [
    { dt: "Servicio", dd: servicioDe(catalogo, l.servicio)?.nombre ?? l.servicio },
    { dt: "Adicionales", dd: l.extras.map((x) => adicionalDe(catalogo, x)?.nombre ?? x).join(", ") },
    { dt: "Nota", dd: l.notaVisita },
    { dt: "Nota fija", dd: cliente?.nota },
    { dt: "Total", dd: pesos(l.importe), fuerte: true },
  ].filter((f) => f.dd);

  return (
    <>
      <div className="grid justify-items-start gap-5">
        <Chapa patente={l.patente} grande />
        <div className="w-full">
          <p className="text-[1.375rem] leading-tight font-semibold wrap-anywhere">{[l.modelo, cliente?.nombre].filter(Boolean).join(" de ")}</p>
          <div className="mt-1 flex items-center justify-between gap-3">
            <p title={detalleDeLlegada(l, estado.ahora)} className={`tabular-nums ${semaforo === "noLlega" ? "text-error" : "text-tinta-suave"}`}>
              {textoDeLaHora(estado, l)}
            </p>
            {conHoraDeRetiro(l) ? (
              <button type="button" onClick={(ev) => ir(ev, l, "hora")} className="boton boton-secundario min-h-11 shrink-0 px-3">Cambiar hora</button>
            ) : null}
          </div>
        </div>
      </div>
      <div className="grid gap-2 empty:hidden">
        <BotonDelAuto lavado={l} estado={estado} hacer={hacer} abrir={ir} principal />
        {chat ? (
          <a href={chat} target="_blank" rel="noopener noreferrer" className="boton boton-secundario">
            {demora ? "Avisar por WhatsApp" : "Escribir por WhatsApp"}
          </a>
        ) : null}
      </div>
      <dl className="grid gap-3">
        {filas.map((f) => (
          <div key={f.dt} className="flex justify-between gap-5">
            <dt className="text-tinta-suave">{f.dt}</dt>
            <dd className={`min-w-0 text-right wrap-anywhere tabular-nums ${f.fuerte ? "font-medium" : ""}`}>{f.dd}</dd>
          </div>
        ))}
      </dl>
      <div className="grid">
        <button type="button" onClick={(ev) => ir(ev, l, "servicio")} className={QUIETO}>Cambiar servicio</button>
        {destino ? (
          <button type="button" onClick={alVolver} disabled={noVuelve !== null} title={noVuelve ?? undefined} className={QUIETO}>
            {noVuelve ?? `Volver a ${destino}`}
          </button>
        ) : null}
        <button type="button" onClick={(ev) => ir(ev, l, "anular")} className={QUIETO}>Anular lavado</button>
      </div>
    </>
  );
}
