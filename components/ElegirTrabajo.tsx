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
  `flex cursor-pointer flex-col justify-center rounded-lg px-2.5 py-2 leading-tight ring-inset has-focus-visible:outline-3 has-focus-visible:outline-petroleo-claro ${
    elegida ? "bg-petroleo text-superficie ring-2 ring-petroleo" : "bg-superficie ring-1 ring-borde-fuerte"
  }`;

/** Servicio, adicionales y el total que va a pagar, con el descuento ya aplicado. */
export function ElegirTrabajo({ servicio, extras, descuento, error, onServicio, onExtras }: Props) {
  const alternar = (id: ExtraId) =>
    onExtras(extras.includes(id) ? extras.filter((x) => x !== id) : EXTRAS_EN_ORDEN.filter((x) => x === id || extras.includes(x)));

  return (
    <>
      <fieldset aria-describedby="error-servicio">
        <legend className="mb-1 font-semibold">Servicio</legend>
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
              <span className="font-semibold">{SERVICIOS[id].nombre}</span>
              <span className="tabular-nums">{pesos(precioCon(id, [], descuento))}</span>
            </label>
          ))}
        </div>
        {error ? <p id="error-servicio" className="mt-1.5 font-medium text-error">{error}</p> : null}
      </fieldset>

      <fieldset>
        <legend className="mb-1 font-semibold">Adicionales</legend>
        <div className="flex flex-wrap gap-2">
          {EXTRAS_EN_ORDEN.map((id) => (
            <label key={id} className={`${opcion(extras.includes(id))} min-h-11 flex-row items-center gap-1.5`}>
              <input type="checkbox" checked={extras.includes(id)} onChange={() => alternar(id)} className="sr-only" />
              <span className="font-semibold">{EXTRAS[id].nombre}</span>
              <span className="tabular-nums">+{pesos(EXTRAS[id].precio)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {servicio ? (
        <p className="flex items-baseline justify-between rounded-md bg-gamuza-suave px-3 py-2 font-medium">
          <span>{descuento ? `Total, con ${descuento}% de descuento por la promo` : "Total"}</span>
          <span className="font-cartel text-xl font-bold tabular-nums">{pesos(precioCon(servicio, extras, descuento))}</span>
        </p>
      ) : descuento ? (
        <p className="rounded-md bg-gamuza-suave px-3 py-2 font-medium">
          Tiene {descuento}% de descuento por la promo. Ya está aplicado.
        </p>
      ) : null}
    </>
  );
}
