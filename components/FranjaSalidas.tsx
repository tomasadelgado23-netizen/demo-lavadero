import type { MouseEvent } from "react";
import { alertasSalida, enlaceDemora, proximasSalidas, textoAlerta } from "@/lib/estimacion";
import type { Estado, LocalId } from "@/lib/tipos";
import { toques } from "@/lib/toques";
import { Chapa } from "./Chapa";
import { ChipSalida } from "./Semaforo";
import type { Hacer } from "./tipos-app";

/** Cuántas salidas entran en la franja; el resto, con «+N más» (S3, la «franja simple»). */
const EN_LA_FRANJA = 5;

/**
 * «Próximas salidas» arriba del tablero (S3): los que siguen adentro, en orden, cada una
 * con ícono + hora, patente y modelo. «+N más» abre la vista por hora de salida.
 * Sin salidas no ocupa lugar.
 */
export function FranjaSalidas({ estado, local, verTodas }: { estado: Estado; local: LocalId; verTodas: () => void }) {
  const lista = proximasSalidas(estado, local);
  if (lista.length === 0) return null;
  const conAviso = new Set(alertasSalida(estado, local).map((a) => a.lavado.id));
  const resto = lista.length - EN_LA_FRANJA;
  return (
    <section aria-label="Próximas salidas" className="flex min-w-0 items-center gap-2.5 max-sm:flex-wrap">
      <h3 className="text-sm font-medium whitespace-nowrap text-tinta-suave">Próximas salidas</h3>
      {/* En el celular se desliza de borde a borde (04): las fichas no se cortan contra el margen.
          `relative`: sin él, los `sr-only` escapan de la lista y la página se corre de costado (QA final, S5). */}
      <ol className="sin-barra relative flex min-w-0 gap-2 overflow-x-auto px-0.5 py-1 max-sm:order-last max-sm:-mx-4 max-sm:w-[calc(100%+2rem)] max-sm:px-4">
        {lista.slice(0, EN_LA_FRANJA).map(({ lavado, listo, semaforo }) => (
          <li
            key={lavado.id}
            className={`grid flex-none gap-1.5 rounded-xl bg-superficie px-2.5 py-2 ${conAviso.has(lavado.id) ? "shadow-[0_0_0_1px_var(--ambar),0_0_0_4px_var(--ambar-suave)]" : "shadow-[0_0_0_1px_var(--borde)]"}`}
          >
            <span className="justify-self-start">
              <ChipSalida salida={lavado.salida} listo={listo} semaforo={semaforo} />
            </span>
            <span className="flex min-w-0 items-center gap-1.5 text-sm">
              <Chapa patente={lavado.patente} mini />
              {lavado.modelo ? <span className="max-w-24 truncate font-medium">{lavado.modelo}</span> : null}
            </span>
          </li>
        ))}
      </ol>
      {resto > 0 ? (
        <button type="button" onClick={verTodas} className="boton min-h-11 shrink-0 px-3.5 text-tinta-suave shadow-[inset_0_0_0_1px_var(--borde-fuerte)] hover:bg-hundido hover:text-tinta">
          +{resto} más
        </button>
      ) : null}
    </section>
  );
}

/**
 * El aviso de 30 min (S5), en una línea: el auto que sale en 30 min o menos (o ya
 * se pasó) y sigue en Esperando o Lavando. «A secado» si está en Lavando y hay
 * lugar en secado; «Avisar por WhatsApp» abre el mensaje al cliente con la hora
 * estimada. Con varios, el más urgente y «+N más» (la vista por hora de salida).
 */
export function AvisoSalida({ estado, local, hacer, verTodas }: { estado: Estado; local: LocalId; hacer: Hacer; verTodas: () => void }) {
  const [primera, ...otras] = alertasSalida(estado, local);
  if (!primera) return null;
  const { lavado } = primera;
  const enlace = enlaceDemora(estado, primera);
  /** El segundo toque le caería al auto que sube a este lugar (QA final, S3). */
  const aSecado = (ev: MouseEvent) => {
    if (toques.accion(ev.timeStamp)) hacer({ tipo: "pasarASecado", datos: { lavadoId: lavado.id } }, { texto: `${lavado.patente} pasó a secado.` });
  };
  return (
    <section aria-label="Salidas cerca" className="flex items-center gap-3 rounded-xl bg-ambar-suave py-1 pr-1 pl-3.5 shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--ambar)_45%,transparent)] max-sm:flex-wrap max-sm:py-2">
      <svg aria-hidden width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-ambar-texto">
        <path d="M10 3 2.5 16.5h15z" />
        <path d="M10 8.5v3.5M10 14.3v.01" />
      </svg>
      <p className="min-w-0 flex-1 font-semibold sm:truncate">{textoAlerta(primera)}</p>
      {/* En el celular las acciones bajan debajo del texto, en vez de apretarlo en una columna (04). */}
      <span className="flex shrink-0 flex-wrap items-center gap-2 max-sm:w-full max-sm:pl-8">
        {enlace ? (
          <a href={enlace} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center px-1 text-sm whitespace-nowrap text-tinta-suave underline decoration-borde-fuerte underline-offset-3 hover:text-tinta">
            Avisar por WhatsApp
          </a>
        ) : null}
        {primera.aSecado ? (
          <button type="button" onClick={aSecado} aria-label={`A secado, ${lavado.patente}`} className="boton boton-principal min-h-10 px-3.5 text-sm">
            A secado
          </button>
        ) : null}
        {otras.length > 0 ? (
          <button type="button" onClick={verTodas} className="boton min-h-10 px-3 text-sm text-tinta-suave hover:bg-hundido hover:text-tinta">
            +{otras.length} más
          </button>
        ) : null}
      </span>
    </section>
  );
}
