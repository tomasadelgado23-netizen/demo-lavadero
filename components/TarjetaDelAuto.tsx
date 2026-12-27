import type { MouseEvent } from "react";
import { SIN_LUGAR_SECADO, avisoSecadoLleno } from "@/lib/etapas";
import { pesos } from "@/lib/formato";
import { estadoDe } from "@/lib/lugares";
import { trabajoDe } from "@/lib/negocio";
import { detalleDeLlegada, diasEnDetailing, enlaceDeDemora, horaDeSalida, listoDeOtroDia, type Semaforo } from "@/lib/tablero";
import type { Estado, Lavado } from "@/lib/tipos";
import { toques } from "@/lib/toques";
import { Chapa } from "./Chapa";
import type { AbrirHoja } from "./HojaDelAuto";
import { IconoFlecha, IconoWhatsApp } from "./Iconos";
import type { Hacer } from "./tipos-app";

const COLOR: Record<Semaforo, string> = { sale: "text-tinta", justo: "text-ambar-texto", noLlega: "text-error" };
/** El dato que manda en la tarjeta: la hora o, en Listos, el importe. */
const GRANDE = "text-[1.375rem] leading-tight font-semibold tabular-nums whitespace-nowrap";

/** Solo la hora: si llega o no, lo dice el color; en palabras, en el título y para el lector de pantalla. */
function Hora({ lavado, estado }: { lavado: Lavado; estado: Estado }) {
  const h = horaDeSalida(estado, lavado);
  if (!h) return null;
  return (
    <span className={`${GRANDE} ${COLOR[h.semaforo]}`}>
      <span aria-hidden>{h.hora}</span>
      <span className="sr-only">{h.enPalabras}</span>
    </span>
  );
}

type Props = { lavado: Lavado; estado: Estado; hacer: Hacer; abrir: AbrirHoja };

/**
 * La acción que sigue: «A secado», «Listo» o «Cobrar» (en la cola, ninguna).
 * Secar es obligatorio (reunión en Alvear): en Lavando no hay «Listo». Con el
 * secado lleno no se puede tocar y dice por qué. «Listo» y «Cobrar» siguen en la hoja.
 */
export function BotonDelAuto({ lavado: l, estado, hacer, abrir, principal = false }: Props & { principal?: boolean }) {
  const etapa = estadoDe(l);
  if (etapa === "esperando" || etapa === "cobrado") return null;
  const clase = `boton shrink-0 whitespace-nowrap ${principal ? "boton-principal" : "boton-secundario relative min-h-11 px-3 group-hover:bg-hundido-hover"}`;
  if (etapa === "lavando" && !l.detailing) {
    const lleno = avisoSecadoLleno(estado, l.local);
    /** El segundo toque le caería al auto que sube a este lugar (QA final, S3). */
    const aSecado = (ev: MouseEvent) => {
      if (toques.accion(ev.timeStamp)) hacer({ tipo: "pasarASecado", datos: { lavadoId: l.id } }, { texto: `${l.patente} pasó a secado.` });
    };
    return (
      <button type="button" onClick={aSecado} title={lleno ?? undefined} aria-label={lleno ? `${lleno} ${l.patente}` : `A secado, ${l.patente}`} className={`${clase} disabled:opacity-60`} disabled={lleno !== null}>
        {lleno ? SIN_LUGAR_SECADO : "A secado"}
      </button>
    );
  }
  const [texto, paso] = etapa === "listo" ? (["Cobrar", "cobrar"] as const) : (["Listo", "aviso"] as const);
  return (
    <button type="button" onClick={(ev) => abrir(ev, l, paso)} aria-haspopup={principal ? undefined : "dialog"} aria-label={`${texto}, ${l.patente}`} className={clase}>
      {texto}
    </button>
  );
}

/** Solo con «No llega»: abre WhatsApp con el mensaje de demora. */
function AvisoDeDemora({ lavado, estado }: { lavado: Lavado; estado: Estado }) {
  const enlace = enlaceDeDemora(estado, lavado);
  if (!enlace) return null;
  return (
    <a href={enlace} target="_blank" rel="noopener noreferrer" title="Avisar por WhatsApp" aria-label={`Avisar por WhatsApp que no llega, ${lavado.patente}`} className="relative grid size-11 shrink-0 place-items-center rounded-[10px] hover:bg-hundido-hover">
      <IconoWhatsApp />
    </a>
  );
}

/** «Sale 17:00, no llega. Entró 15:10.» */
function tituloDelAuto(e: Estado, l: Lavado) {
  const h = l.detailing || l.listo !== null ? null : horaDeSalida(e, l);
  return `${h ? `S${h.enPalabras.slice(1)}. ` : ""}${detalleDeLlegada(l, e.ahora)}`;
}

/** Toda la tarjeta (o la fila) abre la hoja; los botones van por encima. */
const Abre = ({ lavado, estado, abrir }: { lavado: Lavado; estado: Estado; abrir: AbrirHoja }) => (
  // El título va acá: este botón cubre la tarjeta, así que es el que recibe el mouse.
  <button
    type="button"
    onClick={(ev) => abrir(ev, lavado)}
    aria-haspopup="dialog"
    aria-label={`Ver ${lavado.patente}`}
    title={tituloDelAuto(estado, lavado)}
    className="absolute inset-0 rounded-xl"
  />
);

/** La nota del cliente es un aviso para el que lava: queda a la vista mientras el auto está adentro. */
function Nota({ lavado, estado }: { lavado: Lavado; estado: Estado }) {
  const nota = lavado.listo === null ? estado.clientes.find((c) => c.id === lavado.clienteId)?.nota : null;
  return nota ? <p className="text-sm wrap-anywhere text-ambar-texto"><span className="sr-only">Nota: </span>{nota}</p> : null;
}

/** Un auto en una columna de Inicio o de Detailing. */
export function TarjetaDelAuto({ lavado: l, estado, hacer, abrir }: Props) {
  const otroDia = listoDeOtroDia(l, estado.ahora);
  return (
    <li className="group relative grid min-w-0 gap-2 rounded-xl bg-superficie p-3 transition-colors hover:bg-hundido">
      <Abre lavado={l} estado={estado} abrir={abrir} />
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <Chapa patente={l.patente} />
        {l.listo !== null ? (
          <span className={GRANDE}>{pesos(l.importe)}</span>
        ) : l.detailing ? (
          <span className="text-tinta-suave tabular-nums">{diasEnDetailing(l, estado.ahora)}</span>
        ) : (
          <Hora lavado={l} estado={estado} />
        )}
      </div>
      <div className="flex min-h-11 items-center gap-1 leading-snug">
        <p className="min-w-0 flex-1 wrap-anywhere">
          {l.modelo ? <span className="block font-medium">{l.modelo}</span> : null}
          <span className="block text-tinta-suave">{trabajoDe(estado, l)}</span>
          {otroDia ? <span className="block text-tinta-suave">{otroDia}</span> : null}
        </p>
        <AvisoDeDemora lavado={l} estado={estado} />
        <BotonDelAuto lavado={l} estado={estado} hacer={hacer} abrir={abrir} />
      </div>
      <Nota lavado={l} estado={estado} />
    </li>
  );
}

const ETAPA = { esperando: "En cola", lavando: "Lavando", secado: "Secado", listo: "Listos", cobrado: "" } as const;

/** Un auto en «Por hora»: la hora primero, y en el celular la acción abajo. */
export function FilaDelAuto({ lavado: l, estado, hacer, abrir }: Props) {
  return (
    <li className="group relative grid min-h-14.5 grid-cols-[3.75rem_auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-xl px-3 py-2 leading-snug transition-colors hover:bg-superficie lg:grid-cols-[4.5rem_6.75rem_minmax(0,16rem)_minmax(0,1fr)_11rem_auto] lg:gap-x-5">
      <Abre lavado={l} estado={estado} abrir={abrir} />
      <span><Hora lavado={l} estado={estado} /></span>
      <Chapa patente={l.patente} chica />
      <div className="min-w-0 wrap-anywhere">
        {l.modelo ? <span className="block font-medium">{l.modelo}</span> : null}
        <span className="block text-tinta-suave">{trabajoDe(estado, l)}</span>
        <Nota lavado={l} estado={estado} />
      </div>
      <span className="text-tinta-suave max-lg:col-span-2 max-lg:row-start-2">{ETAPA[estadoDe(l)]}</span>
      <span className="flex items-center justify-end gap-1 [&>button]:min-w-28 max-lg:col-span-2 max-lg:row-start-2">
        <AvisoDeDemora lavado={l} estado={estado} />
        <BotonDelAuto lavado={l} estado={estado} hacer={hacer} abrir={abrir} />
      </span>
      <span className="max-lg:col-start-4 max-lg:row-start-1"><IconoFlecha /></span>
    </li>
  );
}
