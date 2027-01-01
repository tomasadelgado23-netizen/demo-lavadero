import type { KeyboardEvent, MouseEvent } from "react";
import { SIN_LUGAR_SECADO, avisoSecadoLleno } from "@/lib/etapas";
import { pesos } from "@/lib/formato";
import { SIN_LUGAR_LAVADO, avisoSinLugar, estadoDe } from "@/lib/lugares";
import { trabajoDe } from "@/lib/negocio";
import { detalleDeLlegada, diasEnDetailing, enlaceDeDemora, horaDeSalida, listoDeOtroDia, type Semaforo } from "@/lib/tablero";
import { telefonoLegible } from "@/lib/telefono";
import type { Estado, Lavado } from "@/lib/tipos";
import { toques } from "@/lib/toques";
import { Chapa } from "./Chapa";
import type { AbrirHoja } from "./HojaDelAuto";
import { IconoFlecha, IconoWhatsApp } from "./Iconos";
import type { Hacer } from "./tipos-app";

const COLOR: Record<Semaforo, string> = { sale: "text-tinta", noLlega: "text-error" };
/** El dato que manda en la tarjeta: la hora o, en Listos, el importe. */
const GRANDE = "text-[1.375rem] leading-tight font-semibold tabular-nums whitespace-nowrap";

/** Solo la hora: si llega o no, lo dice el color; en palabras, en el título y para el lector de pantalla. */
function Hora({ lavado, estado }: { lavado: Lavado; estado: Estado }) {
  const h = horaDeSalida(estado, lavado);
  if (!h) return null;
  return (
    <span className={`${GRANDE} inline-block text-right ${COLOR[h.semaforo]}`}>
      <span aria-hidden>{h.hora}</span>
      {h.dia ? <span aria-hidden className="block text-sm font-normal text-tinta-suave">{h.dia}</span> : null}
      <span className="sr-only">{h.enPalabras}</span>
    </span>
  );
}

/**
 * «Lavar» o «A secado» sacan la tarjeta de la columna y, con teclado, el foco quedaría en
 * `body` (QA total, S6): sigue en la acción del auto de al lado, en ese auto o en
 * el contenido. Mira los autos antes de sacarla y mueve el foco después.
 */
function seguirConElFoco(boton: HTMLElement | null) {
  if (!boton || document.activeElement !== boton) return;
  const tarjeta = boton.closest("li");
  const vecina = tarjeta?.nextElementSibling ?? tarjeta?.previousElementSibling;
  requestAnimationFrame(() => {
    // En «Por hora» la fila sigue en su lugar y no hay nada que mover.
    if (document.activeElement && document.activeElement !== document.body) return;
    const destinos = [...(vecina?.isConnected ? [...vecina.querySelectorAll("button")].reverse() : []), document.querySelector<HTMLElement>("main")];
    for (const d of destinos) {
      d?.focus({ preventScroll: true });
      if (d && document.activeElement === d) return;
    }
  });
}
/** Con Enter apretado, el foco que sigue pasaría un auto atrás de otro. */
const sinRepetir = (ev: KeyboardEvent) => {
  if (ev.repeat) ev.preventDefault();
};

type Props = { lavado: Lavado; estado: Estado; hacer: Hacer; abrir: AbrirHoja };

/**
 * La acción que sigue: «Lavar», «A secado», «Listo» o «Cobrar» (en la cola de
 * detailing, ninguna: entra solo). Secar es obligatorio (reunión en Alvear): en
 * Lavando no hay «Listo». Sin lugar en la etapa que sigue no se puede tocar y
 * dice por qué. «Listo» y «Cobrar» siguen en la hoja.
 */
export function BotonDelAuto({ lavado: l, estado, hacer, abrir, principal = false }: Props & { principal?: boolean }) {
  const etapa = estadoDe(l);
  if (etapa === "cobrado" || (etapa === "esperando" && l.detailing)) return null;
  const clase = `boton shrink-0 whitespace-nowrap ${principal ? "boton-principal" : "boton-secundario relative min-h-11 px-3 group-hover:bg-hundido-hover"}`;
  if (etapa === "esperando" || (etapa === "lavando" && !l.detailing)) {
    const sigue =
      etapa === "esperando"
        ? { tipo: "pasarALavado" as const, texto: "Lavar", hecho: "pasó a Lavando", lleno: avisoSinLugar(estado, l.local), sinLugar: SIN_LUGAR_LAVADO }
        : { tipo: "pasarASecado" as const, texto: "A secado", hecho: "pasó a secado", lleno: avisoSecadoLleno(estado, l.local), sinLugar: SIN_LUGAR_SECADO };
    const { lleno } = sigue;
    /** El segundo toque le caería al auto que sube a este lugar (QA final, S3). */
    const pasar = (ev: MouseEvent) => {
      if (!toques.accion(ev.timeStamp)) return;
      // En la hoja, el foco lo devuelve ella al cerrarse.
      if (!principal) seguirConElFoco(ev.currentTarget as HTMLElement | null);
      hacer({ tipo: sigue.tipo, datos: { lavadoId: l.id } }, { texto: `${l.patente} ${sigue.hecho}.` });
    };
    return (
      <button type="button" onClick={pasar} onKeyDown={sinRepetir} title={lleno ?? undefined} aria-label={lleno ? `${lleno} ${l.patente}` : `${sigue.texto}, ${l.patente}`} className={`${clase} disabled:opacity-60`} disabled={lleno !== null}>
        {lleno ? sigue.sinLugar : sigue.texto}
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

/** Las notas, la de la visita y la fija del cliente, son un aviso para el que lava: quedan a la vista mientras el auto está adentro. */
function Nota({ lavado, estado }: { lavado: Lavado; estado: Estado }) {
  if (lavado.listo !== null) return null;
  const notas = [["Nota", lavado.notaVisita], ["Nota fija", estado.clientes.find((c) => c.id === lavado.clienteId)?.nota]] as const;
  return notas.map(([cual, nota]) => (nota ? <p key={cual} className="text-sm wrap-anywhere text-ambar-texto"><span className="sr-only">{cual}: </span>{nota}</p> : null));
}

/** A quién se le entrega (cola-y-carga, S5): el nombre, si lo tenemos, y el teléfono. */
function ClienteDelAuto({ lavado, estado }: { lavado: Lavado; estado: Estado }) {
  const cliente = estado.clientes.find((c) => c.id === lavado.clienteId);
  if (!cliente) return null;
  return (
    <p className="min-w-0 leading-snug wrap-anywhere">
      {cliente.nombre ? <span className="block font-medium">{cliente.nombre}</span> : null}
      <span className="block text-tinta-suave tabular-nums">{telefonoLegible(cliente.telefono)}</span>
    </p>
  );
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
      <ClienteDelAuto lavado={l} estado={estado} />
      {/* Si la palabra más larga no entra al lado del botón, el botón baja de renglón (QA total, S10). */}
      <div className="flex min-h-11 flex-wrap items-center gap-1 leading-snug">
        <p className="max-w-full flex-[1_1_6rem] wrap-break-word">
          {l.modelo ? <span className="block">{l.modelo}</span> : null}
          <span className="block text-tinta-suave">{trabajoDe(estado, l)}</span>
          {otroDia ? <span className="block text-tinta-suave">{otroDia}</span> : null}
        </p>
        <span className="ml-auto flex items-center gap-1 empty:hidden">
          <AvisoDeDemora lavado={l} estado={estado} />
          <BotonDelAuto lavado={l} estado={estado} hacer={hacer} abrir={abrir} />
        </span>
      </div>
      <Nota lavado={l} estado={estado} />
    </li>
  );
}

const ETAPA = { esperando: "En espera", lavando: "Lavando", secado: "Secado", listo: "Listos", cobrado: "" } as const;

/** Un auto en «Por hora»: la hora primero, y en el celular la acción abajo. */
export function FilaDelAuto({ lavado: l, estado, hacer, abrir }: Props) {
  return (
    <li className="group relative grid min-h-14.5 grid-cols-[3.75rem_auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-xl px-3 py-2 leading-snug transition-colors hover:bg-superficie lg:grid-cols-[4.5rem_6.75rem_minmax(0,13rem)_minmax(0,16rem)_minmax(0,1fr)_11rem_auto] lg:gap-x-5">
      <Abre lavado={l} estado={estado} abrir={abrir} />
      <span><Hora lavado={l} estado={estado} /></span>
      <Chapa patente={l.patente} chica />
      {/* En el celular, el cliente arriba del auto; en la computadora, cada uno en su columna. */}
      <div className="grid min-w-0 gap-1 lg:contents">
        <ClienteDelAuto lavado={l} estado={estado} />
        <div className="min-w-0 wrap-anywhere lg:col-start-4">
          {l.modelo ? <span className="block">{l.modelo}</span> : null}
          <span className="block text-tinta-suave">{trabajoDe(estado, l)}</span>
          <Nota lavado={l} estado={estado} />
        </div>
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
