import { MAX_NOMBRE_CATALOGO } from "@/lib/acciones";
import { probar, type Pedido } from "@/lib/comandos";
import { nombreLocal } from "@/lib/negocio";
import type { Adicional, Estado, LocalId, Servicio } from "@/lib/tipos";
import { FilaAjuste, type ErrorFila } from "./FilaAjuste";

export type Resultado = { ok: true; estado: Estado } | { ok: false; errores: Record<string, string | undefined> };

const LISTA = "mt-5 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde";
const PRECIO = { rotulo: "Precio", ancho: "w-36", numerico: true, max: 12 };
const NOMBRE = { rotulo: "Nombre", ancho: "w-full sm:w-52", max: MAX_NOMBRE_CATALOGO };
const DESCRIPCION = { rotulo: "Qué incluye", max: 120, largo: true };

type Aplicar = (pedido: Pedido, texto: string) => string | null;
type Props = { estado: Estado; local: LocalId; aplicar: Aplicar; titulo: string; bajada: string } & (
  | { tipo: "servicios"; items: Servicio[] }
  | { tipo: "adicionales"; items: Adicional[] }
);

/** El error de un renglón, en el campo que hay que corregir: nombre, descripción o precio. */
const enCampo = (error: string | null, r: Resultado, campos: string[]): ErrorFila => {
  if (error === null || r.ok) return error;
  const campo = campos.findIndex((c) => r.errores[c]);
  return { texto: error, campo: campo === -1 ? campos.length - 1 : campo };
};

/**
 * Alta, baja y modificación de los servicios o adicionales del local donde estás
 * (S37). Lo que no se ofrece va abajo, apagado, y se puede volver a ofrecer.
 */
export function ListaCatalogo(props: Props) {
  const { estado, local, aplicar, titulo, bajada } = props;
  const esServicio = props.tipo === "servicios";
  const palabra = esServicio ? "servicio" : "adicional";
  const prefijo = esServicio ? "servicio" : "adicional";
  const claves = esServicio ? ["nombre", "descripcion", "precio"] : ["nombre", "precio"];
  const items: (Servicio | Adicional)[] = props.items;
  const ofrecidos = items.filter((x) => x.activo);
  const apagados = items.filter((x) => !x.activo);
  const en = nombreLocal(estado, local);

  const campos = (id: string, x: Partial<Servicio> | null) => [
    { id: `${prefijo}-${id}-nombre`, valor: x?.nombre ?? "", ...NOMBRE },
    ...(esServicio
      ? [{ id: `${prefijo}-${id}-descripcion`, valor: x?.descripcion ?? "", placeholder: "Opcional", ...DESCRIPCION }]
      : []),
    { id: `${prefijo}-${id}-precio`, valor: x ? String(x.precio) : "", placeholder: x ? undefined : "Ej.: 18.000", ...PRECIO },
  ];
  const leer = (valores: string[]) =>
    esServicio ? { nombre: valores[0], descripcion: valores[1], precio: valores[2] } : { nombre: valores[0], precio: valores[1] };

  /** El error va al campo que hay que corregir: por eso se prueba también acá. */
  const mandar = (pedido: Pedido, texto: string) => enCampo(aplicar(pedido, texto), probar(estado, pedido), claves);
  const editar = (x: Servicio | Adicional, valores: string[]) => {
    const datos = leer(valores);
    const pedido: Pedido = esServicio
      ? { tipo: "editarServicio", datos: { local, servicio: x.id, datos: { descripcion: "", ...datos } } }
      : { tipo: "editarAdicional", datos: { local, extra: x.id, datos } };
    return mandar(pedido, `${datos.nombre.trim()}: guardado.`);
  };
  const crear = (valores: string[]) => {
    const datos = leer(valores);
    const pedido: Pedido = esServicio
      ? { tipo: "crearServicio", datos: { local, datos: { descripcion: "", ...datos } } }
      : { tipo: "crearAdicional", datos: { local, datos } };
    return mandar(pedido, `${datos.nombre.trim()}: se ofrece desde ya en ${en}.`);
  };
  const ofrecer = (x: Servicio | Adicional, si: boolean) => {
    const pedido: Pedido = esServicio
      ? { tipo: "ofrecerServicio", datos: { local, servicio: x.id, ofrecer: si } }
      : { tipo: "ofrecerAdicional", datos: { local, extra: x.id, ofrecer: si } };
    return aplicar(pedido, si ? `${x.nombre}: se ofrece otra vez en ${en}.` : `${x.nombre}: ya no se ofrece en ${en}.`);
  };

  const fila = (x: Servicio | Adicional) => (
    <FilaAjuste
      key={`${x.id}-${x.nombre}-${x.precio}-${"descripcion" in x ? x.descripcion : ""}-${x.activo}`}
      titulo={x.nombre}
      detalle={x.activo ? undefined : "No se ofrece"}
      atenuada={!x.activo}
      campos={campos(x.id, x)}
      guardar={(valores) => editar(x, valores)}
      accion={{ texto: x.activo ? "Dejar de ofrecer" : "Volver a ofrecer", hacer: () => ofrecer(x, !x.activo) }}
    />
  );

  return (
    <section aria-labelledby={`ajustes-${props.tipo}`}>
      <h2 id={`ajustes-${props.tipo}`} className="text-xl font-medium">{titulo}</h2>
      <p className="mt-1 text-tinta-suave">{bajada}</p>
      <ul className={LISTA}>{ofrecidos.map(fila)}</ul>

      {apagados.length > 0 ? (
        <>
          <h3 className="mt-8 font-medium text-tinta-suave">
            No se ofrecen <span className="font-normal">({apagados.length})</span>
          </h3>
          <p className="mt-1 text-sm text-tinta-suave">No aparecen al cargar un auto; el historial los sigue nombrando.</p>
          <ul className="mt-3 divide-y divide-borde border-y border-borde">{apagados.map(fila)}</ul>
        </>
      ) : null}

      <ul aria-label={`Nuevo ${palabra}`} className="mt-8 border-t-2 border-b border-tinta border-b-borde">
        <FilaAjuste
          key={`nuevo-${items.length}`}
          titulo={`Nuevo ${palabra}`}
          detalle={`Solo en ${en}; el otro local no cambia.`}
          campos={campos("nuevo", null)}
          guardar={crear}
          boton="Agregar"
        />
      </ul>
    </section>
  );
}
