import { pesos } from "@/lib/formato";
import { adicionalesOfrecidos, desglose, serviciosOfrecidos } from "@/lib/negocio";
import type { Descuento } from "@/lib/consultas";
import type { Catalogo, ExtraId, ServicioId } from "@/lib/tipos";
import { CampoTotal } from "./CampoTotal";
import { Error } from "./ErrorDeCampo";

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
  `relative flex min-h-11.5 cursor-pointer flex-wrap items-center justify-between gap-x-2 rounded-[10px] bg-hundido px-3.5 py-1.5 leading-tight transition-colors hover:bg-hundido-hover has-focus-visible:outline-3 has-focus-visible:outline-tinta max-sm:px-2.5 lg:min-h-13 lg:flex-col lg:items-start lg:justify-center lg:px-3 lg:py-1 ${
    elegida ? "ring-2 ring-tinta ring-inset" : ""
  }`;
/** En la computadora, de a tres y el precio abajo (cola-y-carga, S3). */
const OPCIONES = "grid grid-cols-2 gap-1.5 max-lg:[&>:last-child:nth-child(odd)]:col-span-full lg:grid-cols-3";
const PRECIO = "text-tinta-suave tabular-nums";

/** El servicio, con el precio de lista: la promo se descuenta en el total. Solo los que ofrece el local; la descripción, en el título. */
export function ElegirServicio({ catalogo, servicio, error, onServicio }: Pick<Props, "catalogo" | "servicio" | "error" | "onServicio">) {
  return (
    <fieldset aria-describedby="error-servicio" className="min-w-0">
      <legend className="mb-1.5">Servicio</legend>
      <div className={OPCIONES}>
        {serviciosOfrecidos(catalogo).map(({ id, nombre, precio, descripcion }) => (
          <label key={id} title={descripcion} className={opcion(servicio === id)}>
            <input id={`servicio-${id}`} type="radio" name="servicio" checked={servicio === id} onChange={() => onServicio(id)} className="sr-only" />
            {nombre}
            <span className={PRECIO}>{pesos(precio)}</span>
          </label>
        ))}
      </div>
      <Error id="error-servicio" texto={error} />
    </fieldset>
  );
}

/** Los adicionales que ofrece el local, en el orden del catálogo aunque se toquen salteados. */
export function ElegirAdicionales({ catalogo, extras, error, onExtras }: Pick<Props, "catalogo" | "extras" | "error" | "onExtras">) {
  const ofrecidos = adicionalesOfrecidos(catalogo);
  const alternar = (id: ExtraId) =>
    onExtras(extras.includes(id) ? extras.filter((x) => x !== id) : ofrecidos.map((x) => x.id).filter((x) => x === id || extras.includes(x)));
  if (ofrecidos.length === 0) return null;

  return (
    <fieldset aria-describedby="error-extras" className="min-w-0">
      <legend className="mb-1.5">Adicionales</legend>
      <div className={OPCIONES}>
        {ofrecidos.map(({ id, nombre, precio }) => (
          <label key={id} className={opcion(extras.includes(id))}>
            <input type="checkbox" name="adicionales" checked={extras.includes(id)} onChange={() => alternar(id)} className="sr-only" />
            {nombre}
            <span className={PRECIO}>{pesos(precio)}</span>
          </label>
        ))}
      </div>
      <Error id="error-extras" texto={error} />
    </fieldset>
  );
}

/**
 * Lo que va a pagar. Arriba van los precios de lista; con promo, la rebaja se
 * muestra aparte, para que servicio más adicionales menos la promo dé el total.
 * El total se puede escribir a mano (`escrito`; cola-y-carga, S4).
 */
export function TotalTrabajo(props: Pick<Props, "catalogo" | "servicio" | "extras" | "descuento" | "error"> & { escrito: string | undefined; setEscrito: (valor: string | undefined) => void }) {
  const { catalogo, servicio, extras, descuento, escrito, setEscrito, error } = props;
  if (servicio) {
    const d = desglose(catalogo, servicio, extras, descuento?.porcentaje ?? null);
    return (
      <div>
        {d.rebaja > 0 ? (
          <p className="text-tinta-suave tabular-nums">
            {pesos(d.lista)} menos {descuento?.porcentaje}% por {descuento?.motivo}: −{pesos(d.rebaja)}
          </p>
        ) : null}
        <CampoTotal id="campo-importe" valor={d.total} lista={d.total} escrito={escrito} setEscrito={setEscrito} error={error} />
      </div>
    );
  }
  return descuento ? <p className="text-tinta-suave">Tiene {descuento.porcentaje}% de descuento por {descuento.motivo}. Se aplica en el total.</p> : null;
}
