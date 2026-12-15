import { pesos } from "@/lib/formato";
import { adicionalesOfrecidos, desglose, servicioDe, serviciosOfrecidos } from "@/lib/negocio";
import type { Descuento } from "@/lib/consultas";
import type { Catalogo, ExtraId, ServicioId } from "@/lib/tipos";
import { Renglon } from "./Renglon";

type Props = {
  catalogo: Catalogo;
  servicio: ServicioId | null;
  extras: ExtraId[];
  descuento: Descuento | null;
  error?: string;
  onServicio: (id: ServicioId) => void;
  onExtras: (extras: ExtraId[]) => void;
};

const opcion = (elegida: boolean) =>
  `flex min-h-14 cursor-pointer flex-col justify-center rounded-[10px] px-3 py-2 leading-tight transition-colors ring-inset has-focus-visible:outline-3 has-focus-visible:outline-tinta bajita:min-h-12 bajita:py-1.5 ${
    elegida ? "bg-hundido ring-2 ring-tinta" : "bg-superficie ring-1 ring-borde-fuerte hover:bg-hundido"
  }`;

/**
 * El servicio, con el precio de lista: la promo se descuenta en el total, a la
 * vista. Solo los que ofrece el local. En la computadora, hasta seis entran en
 * una fila, para que «Cargar» siga a la vista sin bajar.
 */
export function ElegirServicio({ catalogo, servicio, error, onServicio }: Pick<Props, "catalogo" | "servicio" | "error" | "onServicio">) {
  const ofrecidos = serviciosOfrecidos(catalogo);
  const columnas = ofrecidos.length <= 4 ? "@2xl:grid-cols-4" : ofrecidos.length === 5 ? "@2xl:grid-cols-5" : "@2xl:grid-cols-6";
  return (
    <Renglon rotulo="Servicio" describe="error-servicio">
        <div className={`grid grid-cols-2 gap-2 ${columnas}`}>
          {ofrecidos.map(({ id, nombre, precio }) => (
            <label key={id} className={opcion(servicio === id)}>
              <input
                id={`servicio-${id}`}
                type="radio"
                name="servicio"
                checked={servicio === id}
                onChange={() => onServicio(id)}
                className="sr-only"
              />
              <span className="font-medium">{nombre}</span>
              <span className="font-mono text-sm text-tinta-suave tabular-nums">{pesos(precio)}</span>
            </label>
          ))}
        </div>
        {servicio && servicioDe(catalogo, servicio)?.descripcion ? (
          <p className="mt-1.5 text-tinta-suave">{servicioDe(catalogo, servicio)?.descripcion}</p>
        ) : null}
        {error ? <p id="error-servicio" className="mt-1.5 font-medium text-error">{error}</p> : null}
    </Renglon>
  );
}

/** Los adicionales que ofrece el local, en el orden del catálogo aunque se toquen salteados. */
export function ElegirAdicionales({ catalogo, extras, onExtras }: Pick<Props, "catalogo" | "extras" | "onExtras">) {
  const ofrecidos = adicionalesOfrecidos(catalogo);
  const alternar = (id: ExtraId) =>
    onExtras(extras.includes(id) ? extras.filter((x) => x !== id) : ofrecidos.map((x) => x.id).filter((x) => x === id || extras.includes(x)));
  if (ofrecidos.length === 0) return null;

  return (
    <Renglon rotulo="Adicionales" detalle="Opcional">
        <div className="grid grid-cols-2 gap-2 @md:grid-cols-3 @2xl:grid-cols-5">
          {ofrecidos.map(({ id, nombre, precio }) => (
            <label key={id} className={opcion(extras.includes(id))}>
              <input type="checkbox" name="adicionales" checked={extras.includes(id)} onChange={() => alternar(id)} className="sr-only" />
              <span className="font-medium">{nombre}</span>
              <span className="font-mono text-sm text-tinta-suave tabular-nums">+{pesos(precio)}</span>
            </label>
          ))}
        </div>
    </Renglon>
  );
}

/**
 * Lo que va a pagar. Arriba van los precios de lista; con promo, la rebaja se
 * muestra aparte, para que servicio más adicionales menos la promo dé el total.
 */
export function TotalTrabajo({ catalogo, servicio, extras, descuento }: Pick<Props, "catalogo" | "servicio" | "extras" | "descuento">) {
  if (servicio) {
    const d = desglose(catalogo, servicio, extras, descuento?.porcentaje ?? null);
    return (
      <div className="flex flex-col gap-0.5">
        {d.rebaja > 0 ? (
          <p className="font-mono text-tinta-suave tabular-nums">
            {pesos(d.lista)} <span className="font-sans">menos {descuento?.porcentaje}% por {descuento?.motivo}:</span> −{pesos(d.rebaja)}
          </p>
        ) : null}
        <p className="flex items-baseline gap-3">
          <span className="text-tinta-suave">Total</span>
          <span className="font-mono text-xl font-medium tabular-nums">{pesos(d.total)}</span>
        </p>
      </div>
    );
  }
  return descuento ? <p className="text-tinta-suave">Tiene {descuento.porcentaje}% de descuento por {descuento.motivo}. Se aplica en el total.</p> : null;
}
