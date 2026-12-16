import { cifrasDeCaja } from "@/lib/consultas";
import { diaCorto, hora, pesos } from "@/lib/formato";
import { nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { IconoCargar } from "./Iconos";

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const autos = (n: number) => (n === 1 ? "1 auto" : `${n} autos`);

/** «Cargar gasto»: abre la hoja al costado (en el celular, a pantalla completa). */
export const BotonGasto = ({ abrir, ancho = false }: { abrir: () => void; ancho?: boolean }) => (
  <button type="button" onClick={abrir} aria-haspopup="dialog" className={`boton boton-fuerte gap-2 whitespace-nowrap ${ancho ? "w-full" : "ml-auto"}`}>
    <IconoCargar />
    Cargar gasto
  </button>
);

/** Arriba de Caja: el local, el día y hasta qué hora; en la computadora, «Cargar gasto». */
export function CabeceraCaja({ estado, local, abrir }: { estado: Estado; local: LocalId; abrir?: () => void }) {
  return (
    <header className="flex shrink-0 items-center gap-4">
      <div className="min-w-0">
        <h2 className="text-2xl leading-tight max-lg:text-[1.375rem]">Caja de {nombreLocal(local)}</h2>
        <p className="text-sm text-tinta-suave tabular-nums">
          {mayuscula(diaCorto(estado.ahora))} · hasta las {hora(estado.ahora)}
        </p>
      </div>
      {abrir ? <BotonGasto abrir={abrir} /> : null}
    </header>
  );
}

/**
 * Las cuatro cifras del día, en colores neutros y sin comparar con la semana
 * pasada (S19). Facturado es lo cobrado más lo que falta cobrar (S6).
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
  const cifras = [
    { texto: "Facturado", monto: c.facturado, detalle: `${autos(c.autos)} · cobrado + falta cobrar` },
    { texto: "Cobrado", monto: c.cobrado, detalle: c.cobrado ? `${pesos(c.efectivo)} en efectivo` : "Todavía nada" },
    { texto: "Falta cobrar", monto: c.porCobrar, detalle: c.autosSinCobrar ? `${autos(c.autosSinCobrar)} sin pagar` : "Nada pendiente" },
    { texto: "Gastos", monto: c.gastos, detalle: gastos },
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
        </div>
      ))}
    </dl>
  );
}
