import { pesos } from "@/lib/formato";
import { EXTRAS, EXTRAS_EN_ORDEN, SERVICIOS, SERVICIOS_EN_ORDEN, precioCon } from "@/lib/negocio";
import type { Catalogo, ExtraId, ServicioId } from "@/lib/tipos";
import { Renglon } from "./Renglon";

type Props = {
  catalogo: Catalogo;
  servicio: ServicioId | null;
  extras: ExtraId[];
  descuento: number | null;
  error?: string;
  onServicio: (id: ServicioId) => void;
  onExtras: (extras: ExtraId[]) => void;
};

const opcion = (elegida: boolean) =>
  `flex min-h-14 cursor-pointer flex-col justify-center rounded-[10px] px-3 py-2 leading-tight transition-colors ring-inset has-focus-visible:outline-3 has-focus-visible:outline-ambar bajita:min-h-12 bajita:py-1.5 ${
    elegida ? "bg-hundido ring-2 ring-ambar" : "bg-superficie ring-1 ring-borde hover:bg-hundido"
  }`;

/** Servicio y adicionales, cada uno en su renglón, con el precio ya descontado. */
export function ElegirTrabajo({ catalogo, servicio, extras, descuento, error, onServicio, onExtras }: Props) {
  const alternar = (id: ExtraId) =>
    onExtras(extras.includes(id) ? extras.filter((x) => x !== id) : EXTRAS_EN_ORDEN.filter((x) => x === id || extras.includes(x)));

  return (
    <>
      <Renglon rotulo="Servicio" describe="error-servicio">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {SERVICIOS_EN_ORDEN.map((id) => (
            <label key={id} className={opcion(servicio === id)}>
              <input
                id={`servicio-${id}`}
                type="radio"
                name="servicio"
                checked={servicio === id}
                onChange={() => onServicio(id)}
                className="sr-only"
              />
              <span className="font-medium">{SERVICIOS[id].nombre}</span>
              <span className="font-mono text-sm text-tinta-suave tabular-nums">{pesos(precioCon(catalogo, id, [], descuento))}</span>
            </label>
          ))}
        </div>
        {servicio ? <p className="mt-1.5 text-tinta-suave">{catalogo.servicios[servicio].descripcion}</p> : null}
        {error ? <p id="error-servicio" className="mt-1.5 font-medium text-error">{error}</p> : null}
      </Renglon>

      <Renglon rotulo="Adicionales" detalle="Opcional">
        <div className="grid grid-cols-3 gap-2 md:grid-cols-5">
          {EXTRAS_EN_ORDEN.map((id) => (
            <label key={id} className={opcion(extras.includes(id))}>
              <input type="checkbox" name="adicionales" checked={extras.includes(id)} onChange={() => alternar(id)} className="sr-only" />
              <span className="font-medium max-md:text-sm">{EXTRAS[id].nombre}</span>
              <span className="font-mono text-sm text-tinta-suave tabular-nums">+{pesos(catalogo.extras[id].precio)}</span>
            </label>
          ))}
        </div>
      </Renglon>
    </>
  );
}

/** Lo que va a pagar, con el descuento de la promo ya aplicado. */
export function TotalTrabajo({ catalogo, servicio, extras, descuento }: Pick<Props, "catalogo" | "servicio" | "extras" | "descuento">) {
  if (servicio) {
    return (
      <p className="flex items-baseline gap-3">
        <span className="text-tinta-suave">{descuento ? `Total, con ${descuento}% de descuento por la promo` : "Total"}</span>
        <span className="font-mono text-xl font-medium tabular-nums">{pesos(precioCon(catalogo, servicio, extras, descuento))}</span>
      </p>
    );
  }
  return descuento ? <p className="text-tinta-suave">Tiene {descuento}% de descuento por la promo. Ya está aplicado.</p> : null;
}
