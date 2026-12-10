import { pesos } from "@/lib/formato";
import { EXTRAS, EXTRAS_EN_ORDEN, SERVICIOS, SERVICIOS_EN_ORDEN, precioCon } from "@/lib/negocio";
import type { ExtraId, ServicioId } from "@/lib/tipos";

type Props = {
  servicio: ServicioId | null;
  extras: ExtraId[];
  descuento: number | null;
  error?: string;
  onServicio: (id: ServicioId) => void;
  onExtras: (extras: ExtraId[]) => void;
};

const opcion = (elegida: boolean) =>
  `flex cursor-pointer flex-col justify-center rounded-[10px] px-3 py-2 leading-tight transition-colors ring-inset has-focus-visible:outline-3 has-focus-visible:outline-ambar ${
    elegida ? "bg-hundido ring-2 ring-ambar" : "bg-superficie ring-1 ring-borde hover:bg-hundido"
  }`;

/** Servicio, adicionales y el total que va a pagar, con el descuento ya aplicado. */
export function ElegirTrabajo({ servicio, extras, descuento, error, onServicio, onExtras }: Props) {
  const alternar = (id: ExtraId) =>
    onExtras(extras.includes(id) ? extras.filter((x) => x !== id) : EXTRAS_EN_ORDEN.filter((x) => x === id || extras.includes(x)));

  return (
    <>
      <fieldset aria-describedby="error-servicio">
        <legend className="mb-1 font-medium">Servicio</legend>
        <div className="grid grid-cols-2 gap-2">
          {SERVICIOS_EN_ORDEN.map((id) => (
            <label key={id} className={`${opcion(servicio === id)} min-h-16 bajita:min-h-14 bajita:py-1.5`}>
              <input
                id={`servicio-${id}`}
                type="radio"
                name="servicio"
                checked={servicio === id}
                onChange={() => onServicio(id)}
                className="sr-only"
              />
              <span className="font-medium">{SERVICIOS[id].nombre}</span>
              <span className="font-mono text-sm text-tinta-suave tabular-nums">{pesos(precioCon(id, [], descuento))}</span>
            </label>
          ))}
        </div>
        {error ? <p id="error-servicio" className="mt-1.5 font-medium text-error">{error}</p> : null}
      </fieldset>

      <fieldset>
        <legend className="mb-1 font-medium">Adicionales</legend>
        <div className="flex flex-wrap gap-2">
          {EXTRAS_EN_ORDEN.map((id) => (
            <label key={id} className={`${opcion(extras.includes(id))} min-h-11 flex-row items-center gap-1.5`}>
              <input type="checkbox" checked={extras.includes(id)} onChange={() => alternar(id)} className="sr-only" />
              <span className="font-medium">{EXTRAS[id].nombre}</span>
              <span className="font-mono text-sm text-tinta-suave tabular-nums">+{pesos(EXTRAS[id].precio)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {servicio ? (
        <p className="flex items-baseline justify-between rounded-[10px] bg-superficie px-3 py-2 ring-1 ring-borde ring-inset">
          <span>{descuento ? `Total, con ${descuento}% de descuento por la promo` : "Total"}</span>
          <span className="font-mono text-lg font-medium tabular-nums">{pesos(precioCon(servicio, extras, descuento))}</span>
        </p>
      ) : descuento ? (
        <p className="rounded-[10px] bg-superficie px-3 py-2 ring-1 ring-borde ring-inset">
          Tiene {descuento}% de descuento por la promo. Ya está aplicado.
        </p>
      ) : null}
    </>
  );
}
