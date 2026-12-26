import { cifrasDeCaja } from "@/lib/consultas";
import { cajaDelLocal } from "@/lib/consultas/movimientos";
import { diaCorto, hora, pesos } from "@/lib/formato";
import { nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { IconoCargar } from "./Iconos";

/** «Imprimir»: la hoja diaria de la caja para archivar (S9). Abre la impresión del navegador. */
export const BotonImprimir = () => (
  <button type="button" onClick={() => window.print()} className="boton boton-secundario whitespace-nowrap">
    Imprimir
  </button>
);

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const autos = (n: number) => (n === 1 ? "1 auto" : `${n} autos`);

/** Cuántos autos deben y cuántos son de otros días (QA final, S1). */
function faltaCobrar(todos: number, deOtrosDias: number) {
  if (todos === 0) return "Nada pendiente";
  if (deOtrosDias === 0) return `${autos(todos)} sin pagar`;
  return deOtrosDias === todos ? `${autos(todos)} de otros días` : `${autos(todos)}, ${deOtrosDias} de otros días`;
}

/** «Cargar gasto»: abre la hoja al costado (en el celular, a pantalla completa). */
export const BotonGasto = ({ abrir, ancho = false }: { abrir: () => void; ancho?: boolean }) => (
  <button type="button" onClick={abrir} aria-haspopup="dialog" className={`boton boton-fuerte gap-2 whitespace-nowrap ${ancho ? "w-full" : "ml-auto"}`}>
    <IconoCargar />
    Cargar gasto
  </button>
);

/** Arriba de Caja: el local, el día y hasta qué hora; «Imprimir» y, en la computadora, «Cargar gasto». */
export function CabeceraCaja({ estado, local, abrir }: { estado: Estado; local: LocalId; abrir?: () => void }) {
  return (
    <header className="flex shrink-0 items-center gap-4">
      <div className="min-w-0">
        <h2 className="titulo-pantalla">Caja de {nombreLocal(estado, local)}</h2>
        <p className="text-sm text-tinta-suave tabular-nums">
          {mayuscula(diaCorto(estado.ahora))} · hasta las {hora(estado.ahora)}
        </p>
      </div>
      <div className="ml-auto flex shrink-0 gap-2">
        <BotonImprimir />
        {abrir ? <BotonGasto abrir={abrir} /> : null}
      </div>
    </header>
  );
}

/**
 * Las cuatro cifras del día, en colores neutros y sin comparar con la semana
 * pasada (S19). Facturado es lo cobrado más lo de hoy que falta cobrar (S6).
 */
export function CifrasCaja({ estado, local }: { estado: Estado; local: LocalId }) {
  const c = cifrasDeCaja(estado, local);
  const gastos = c.gastos
    ? c.gastosEfectivo === c.gastos
      ? "Todo en efectivo"
      : c.gastosEfectivo
        ? `${pesos(c.gastosEfectivo)} en efectivo`
        : "Nada en efectivo"
    : c.conjuntos
      ? "Solo de los dos locales"
      : "Ninguno hoy";
  // Del día y costos fijos (S8), solo si hay gastos del local.
  const { porTipo: t } = cajaDelLocal(estado, local);
  const porTipo = c.gastos ? `Del día ${pesos(t.diario)} · fijos ${pesos(t.fijo)}` : undefined;
  const cifras: { texto: string; monto: number; detalle: string; extra?: string }[] = [
    { texto: "Facturado", monto: c.facturado, detalle: `${autos(c.autos)} · cobrado + sin cobrar de hoy` },
    { texto: "Cobrado", monto: c.cobrado, detalle: c.cobrado ? `${pesos(c.efectivo)} en efectivo` : "Todavía nada" },
    { texto: "Falta cobrar", monto: c.porCobrar, detalle: faltaCobrar(c.autosSinCobrar, c.deOtrosDias) },
    { texto: "Gastos", monto: c.gastos, detalle: gastos, extra: porTipo },
  ];
  return (
    <dl aria-label="Cifras del día" className="grid shrink-0 grid-cols-2 rounded-2xl bg-superficie shadow-[0_0_0_1px_var(--borde)] lg:grid-cols-4">
      {cifras.map((f, i) => (
        <div
          key={f.texto}
          className={`grid min-w-0 content-start gap-px px-3.5 py-2.5 lg:px-4.5 ${i > 0 ? "lg:shadow-[inset_1px_0_0_var(--borde)]" : ""} ${
            i % 2 ? "max-lg:shadow-[inset_1px_0_0_var(--borde)]" : ""
          } ${i > 1 ? "max-lg:border-t max-lg:border-borde" : ""}`}
        >
          <dt className="text-[0.8125rem] text-tinta-suave">{f.texto}</dt>
          <dd className="font-mono text-xl leading-tight font-medium tabular-nums lg:text-2xl">{pesos(f.monto)}</dd>
          <dd className="text-xs text-tinta-tenue lg:truncate">{f.detalle}</dd>
          {f.extra ? <dd className="text-xs text-tinta-tenue tabular-nums lg:truncate">{f.extra}</dd> : null}
        </div>
      ))}
    </dl>
  );
}
