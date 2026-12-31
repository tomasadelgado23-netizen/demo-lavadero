import { MAX_NOMBRE_CATALOGO } from "@/lib/acciones";
import { pesos } from "@/lib/formato";
import type { Errores } from "@/lib/probar-todos";
import type { Adicional, Servicio } from "@/lib/tipos";
import { toques } from "@/lib/toques";
import { Campo, Flecha, useCampos } from "./AjustesCampos";

export type Item = Servicio | Adicional;
export type DatosItem = { nombre: string; descripcion: string; precio: string; minutos?: string; /** Después de cuál va, por id; vacío, primero. Solo en los cambios. */ lugar?: string };
/** «Lugar en la lista»: dónde está y los otros que se ven. */
export type Lugar = { actual: string; otros: { id: string; nombre: string }[] };

const descripcionDe = (x: Item) => ("descripcion" in x ? x.descripcion : "");

/** Un servicio o adicional: toda la fila lo abre para editarlo. El toque de más de «Guardar cambios» no abre la que sube (QA total, S13). */
export function FilaCatalogo({ id, item, conDescripcion, minutos, abrir }: { id: string; item: Item; conDescripcion: boolean; minutos?: number; abrir: () => void }) {
  // A la vista sin abrirlo: nadie encontraba dónde se cambiaba.
  const tarda = minutos === undefined ? null : `${minutos} min`;
  return (
    <button
      id={id}
      type="button"
      onClick={(ev) => {
        if (toques.abrir(ev.timeStamp)) abrir();
      }}
      className={`-mx-3 grid min-h-14 w-[calc(100%+1.5rem)] grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 rounded-[10px] px-3 py-2 text-left hover:bg-superficie @3xl:gap-x-5 ${
        conDescripcion ? "@3xl:grid-cols-[11rem_minmax(0,1fr)_4.5rem_7rem_6.5rem_auto]" : "@3xl:grid-cols-[minmax(0,1fr)_7rem_6.5rem_auto]"
      }`}
    >
      <span className={`min-w-0 font-medium wrap-anywhere ${item.activo ? "" : "text-tinta-suave"}`}>
        {item.nombre}
        {tarda ? <span className="block font-normal text-tinta-suave tabular-nums @3xl:hidden">{tarda}</span> : null}
      </span>
      {conDescripcion ? <span className="hidden min-w-0 text-tinta-suave @3xl:block">{descripcionDe(item)}</span> : null}
      {conDescripcion ? <span className="hidden text-right text-tinta-suave tabular-nums @3xl:block" title="Minutos de lavado, sin el secado">{tarda}</span> : null}
      <span className="text-right font-medium tabular-nums">{pesos(item.precio)}</span>
      <span className="text-tinta-suave @max-3xl:order-last @max-3xl:col-span-2 @max-3xl:empty:hidden">{item.activo ? null : "No se ofrece"}</span>
      <Flecha />
    </button>
  );
}

/** El mismo formulario para editar uno y para agregar (`item` en `null`). `guardar` recibe lo escrito y solo lo que cambió, y devuelve los errores, o `null` si guardó. */
export function FormularioCatalogo(props: {
  prefijo: string;
  item: Item | null;
  conDescripcion: boolean;
  /** Lo que tarda el lavado. Sin dato no se pide (detailing, adicionales). */
  minutos?: number;
  boton: string;
  guardar: (datos: DatosItem, cambios: Partial<DatosItem>) => Errores | null;
  cerrar: () => void;
  /** Sin dato no se pide: uno nuevo va último y uno que no se ofrece no se ve. */
  lugar?: Lugar;
  /** «Dejar de ofrecer» o «Volver a ofrecer». */
  accion?: { texto: string; hacer: () => Errores | null };
}) {
  const { prefijo, item, conDescripcion, minutos, boton, guardar, cerrar, lugar, accion } = props;
  // Lo que no se toca sigue a lo guardado: si otro equipo cambia el precio, no se lo pisa.
  const { valores: datos, errores, setErrores, escribir, cambios } = useCampos<Required<DatosItem>>({
    nombre: item?.nombre ?? "",
    descripcion: item ? descripcionDe(item) : "",
    precio: item ? pesos(item.precio).replace("$", "") : "",
    minutos: minutos === undefined ? "" : String(minutos),
    lugar: lugar?.actual ?? "",
  });

  const terminar = (r: Errores | null) => {
    if (r === null) return cerrar();
    setErrores(r);
    const campo = (["nombre", "precio", "minutos"] as const).find((c) => r[c]);
    if (campo) document.getElementById(`${prefijo}-${campo}`)?.focus();
  };

  return (
    <form
      onSubmit={(evento) => {
        evento.preventDefault();
        if (!toques.accion(evento.timeStamp)) return;
        const cambiado = cambios();
        const { nombre, descripcion, precio, minutos: tiempo } = datos;
        const resto = { nombre, descripcion, precio };
        const escrito: DatosItem = minutos === undefined ? resto : { ...resto, minutos: tiempo };
        terminar(item && Object.keys(cambiado).length === 0 ? null : guardar(escrito, cambiado));
      }}
      noValidate
      className={`my-1.5 grid items-start gap-x-3 gap-y-4 rounded-xl bg-superficie p-4 sm:px-5 ${
        !conDescripcion
          ? "@3xl:grid-cols-[minmax(0,1fr)_9rem]"
          : minutos === undefined
            ? "@3xl:grid-cols-[12.5rem_minmax(0,1fr)_9rem]"
            : "@3xl:grid-cols-[12.5rem_minmax(0,1fr)_9rem_9rem]"
      }`}
    >
      <Campo id={`${prefijo}-nombre`} rotulo="Nombre" valor={datos.nombre} alCambiar={escribir("nombre")} error={errores.nombre} max={MAX_NOMBRE_CATALOGO} enfocar />
      {conDescripcion ? (
        <Campo id={`${prefijo}-descripcion`} rotulo="Qué incluye" valor={datos.descripcion} alCambiar={escribir("descripcion")} max={120} largo />
      ) : null}
      <Campo
        id={`${prefijo}-precio`}
        rotulo="Precio"
        valor={datos.precio}
        alCambiar={escribir("precio")}
        error={errores.precio}
        max={12}
        numerico
        titulo="Un precio nuevo vale para los autos que se carguen después"
      />
      {minutos !== undefined ? (
        <Campo
          id={`${prefijo}-minutos`}
          rotulo="Minutos de lavado"
          valor={datos.minutos}
          alCambiar={escribir("minutos")}
          error={errores.minutos}
          max={3}
          numerico
          titulo="Promedio, sin el secado. Para calcular a qué hora queda listo cada auto"
        />
      ) : null}
      {lugar ? (
        <div className="col-span-full" title="El orden en que se ven al cargar un vehículo">
          <label htmlFor={`${prefijo}-lugar`} className="mb-1.5 block">Lugar en la lista</label>
          <select id={`${prefijo}-lugar`} value={datos.lugar} onChange={(ev) => escribir("lugar")(ev.target.value)} className="campo w-full max-w-90">
            <option value="">Primero</option>
            {lugar.otros.map((x) => <option key={x.id} value={x.id}>{`Después de ${x.nombre}`}</option>)}
          </select>
        </div>
      ) : null}
      <div className="col-span-full flex flex-wrap gap-2">
        {accion ? (
          <button
            type="button"
            onClick={(ev) => {
              if (toques.accion(ev.timeStamp)) terminar(accion.hacer());
            }}
            className="boton text-tinta-suave hover:text-tinta sm:-ml-4.5"
          >
            {accion.texto}
          </button>
        ) : null}
        <button
          type="button"
          onClick={(ev) => {
            if (toques.abrir(ev.timeStamp)) cerrar();
          }}
          className="boton ml-auto text-tinta-suave hover:text-tinta"
        >
          Cancelar
        </button>
        <button type="submit" className={`boton ${item ? "boton-secundario" : "boton-fuerte"}`}>
          {boton}
        </button>
      </div>
      {errores.oferta ? (
        <p role="alert" className="col-span-full font-medium text-error">
          {errores.oferta}
        </p>
      ) : null}
    </form>
  );
}
