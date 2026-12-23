import { PALABRA_SEMAFORO, listoDe, semaforo, type Semaforo } from "@/lib/estimacion";
import { hora } from "@/lib/formato";
import type { Estado, Lavado } from "@/lib/tipos";

/**
 * El semáforo de la hora de salida (S2), en la «franja simple»: un chip con
 * ícono + hora. Nunca solo color: cada estado tiene su forma de ícono (tilde,
 * reloj, cruz) y su palabra para el lector de pantalla y en el título.
 */
const Icono = ({ children }: { children: React.ReactNode }) => (
  <svg aria-hidden width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
    {children}
  </svg>
);
const ICONO: Record<Semaforo | "sin", React.ReactNode> = {
  llega: <><circle cx="10" cy="10" r="7" /><path d="M6.8 10.2l2.2 2.2 4.2-4.6" /></>,
  justo: <><circle cx="10" cy="10" r="7" /><path d="M10 6.2V10l2.6 1.6" /></>,
  noLlega: <><circle cx="10" cy="10" r="7" /><path d="M7.4 7.4l5.2 5.2M12.6 7.4l-5.2 5.2" /></>,
  sin: <><circle cx="10" cy="10" r="6.5" /><path d="M10 6.5V10l2.5 1.5" /></>,
};
const COLOR: Record<Semaforo | "sin", string> = {
  llega: "text-listo bg-[color-mix(in_srgb,var(--listo)_13%,transparent)]",
  justo: "text-ambar-texto bg-ambar-suave",
  noLlega: "text-error bg-[color-mix(in_srgb,var(--error)_14%,transparent)]",
  sin: "text-tinta-suave shadow-[inset_0_0_0_1px_var(--borde-fuerte)]",
};

/** «Sale 17:15 · listo ~17:20 · No llega»: lo que dice el título del chip. */
export function detalleSalida(salida: number, listo: number | null, s: Semaforo | null) {
  if (listo === null) return `Sale ${hora(salida)}`;
  return `Sale ${hora(salida)} · listo ~${hora(listo)}${s ? ` · ${PALABRA_SEMAFORO[s]}` : ""}`;
}

/** El chip: ícono + hora de salida. `listo` null: ya está listo (o no se estima), sin semáforo. */
export function ChipSalida({ salida, listo, semaforo: s }: { salida: number; listo: number | null; semaforo: Semaforo | null }) {
  const tipo = s ?? "sin";
  return (
    <span title={detalleSalida(salida, listo, s)} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full py-0.5 pr-2.5 pl-1.5 text-sm font-semibold whitespace-nowrap ${COLOR[tipo]}`}>
      <Icono>{ICONO[tipo]}</Icono>
      <span className="sr-only">Sale </span>
      <span className="font-mono tabular-nums">{hora(salida)}</span>
      {s ? <span className="sr-only">, {PALABRA_SEMAFORO[s].toLowerCase()}</span> : null}
    </span>
  );
}

/** El cliente se queda esperando en el local: persona sentada. */
export const IconoEspera = () => (
  <Icono>
    <circle cx="10" cy="5.5" r="2.2" />
    <path d="M6.5 17v-4.5a3.5 3.5 0 0 1 7 0V17M4.5 17h11" />
  </Icono>
);

export const MarcaEspera = () => (
  <span title="Espera en el local" className="inline-flex shrink-0 items-center gap-1 rounded-md bg-hundido px-1.5 py-0.5 text-xs font-medium text-tinta shadow-[inset_0_0_0_1px_var(--borde-fuerte)]">
    <IconoEspera />
    Espera<span className="sr-only"> en el local</span>
  </span>
);

/**
 * La salida en una tarjeta: el chip (con el «listo ~» en el título) y, en el
 * celular, donde no hay título, el «listo ~» a la vista. Sin hora, nada.
 */
export function SalidaDelAuto({ lavado, estado }: { lavado: Lavado; estado: Estado }) {
  if (lavado.salida === undefined && !lavado.esperaEnLocal) return null;
  const listo = lavado.listo === null ? listoDe(estado, lavado) : null;
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {lavado.salida === undefined ? null : <ChipSalida salida={lavado.salida} listo={listo} semaforo={listo === null ? null : semaforo(lavado.salida, listo)} />}
      {listo === null ? null : <span className="text-sm text-tinta-suave tabular-nums lg:hidden">listo ~{hora(listo)}</span>}
      {lavado.esperaEnLocal ? <MarcaEspera /> : null}
    </span>
  );
}
