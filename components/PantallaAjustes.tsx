import { useState } from "react";
import { MAX_NOMBRE_CATALOGO, crearAdicional, crearServicio, editarAdicional, editarServicio, ofrecerAdicional, ofrecerServicio } from "@/lib/acciones";
import { nombreLocal } from "@/lib/negocio";
import type { Adicional, Estado, LocalId, Servicio } from "@/lib/tipos";
import type { Hacer } from "./Demo";
import { AjustesMensajes } from "./AjustesMensajes";
import { AjustesSeguimiento } from "./AjustesSeguimiento";
import { FilaAjuste, type ErrorFila } from "./FilaAjuste";
import { Pestanas } from "./Pestanas";

type Pestana = "servicios" | "adicionales" | "mensajes" | "seguimiento";
type Resultado = { ok: true; estado: Estado } | { ok: false; errores: Record<string, string | undefined> };

const LISTA = "mt-5 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde";
const PRECIO = { rotulo: "Precio", ancho: "w-36", numerico: true, max: 12 };
const NOMBRE = { rotulo: "Nombre", ancho: "w-full sm:w-52", max: MAX_NOMBRE_CATALOGO };
const DESCRIPCION = { rotulo: "Qué incluye", max: 120 };

/** Lo que arma el dueño en cada local: qué incluye cada servicio, cuánto sale, los mensajes y el seguimiento. */
export function PantallaAjustes({ estado, local, hacer }: { estado: Estado; local: LocalId; hacer: Hacer }) {
  const [pestana, setPestana] = useState<Pestana>("servicios");
  const { servicios, extras } = estado.locales[local].catalogo;

  // Valida contra el estado de ahora; si está bien, lo aplica y avisa. Si no, devuelve el error.
  const aplicar = (r: Resultado, texto: string) => {
    if (!r.ok) return Object.values(r.errores).find(Boolean) ?? "Revisá los datos.";
    hacer(() => r.estado, { texto });
    return null;
  };

  return (
    <div className="mx-auto max-w-4xl">
      <Pestanas
        rotulo="Ajustes"
        activa={pestana}
        alElegir={setPestana}
        pestanas={[
          { id: "servicios", texto: "Servicios" },
          { id: "adicionales", texto: "Adicionales" },
          { id: "mensajes", texto: "Mensajes" },
          { id: "seguimiento", texto: "Seguimiento" },
        ]}
      />

      {pestana === "servicios" ? (
        <ListaCatalogo
          key={`servicios-${local}`}
          tipo="servicios"
          titulo={`Servicios de ${nombreLocal(local)}`}
          bajada={`Lo que se ofrece al cargar un auto en ${nombreLocal(local)}. Un precio nuevo vale para los autos que se carguen después: lo ya cargado guarda su importe.`}
          items={servicios}
          estado={estado}
          local={local}
          aplicar={aplicar}
        />
      ) : pestana === "adicionales" ? (
        <ListaCatalogo
          key={`adicionales-${local}`}
          tipo="adicionales"
          titulo={`Adicionales de ${nombreLocal(local)}`}
          bajada={`Se suman a cualquier servicio. Los precios de ${nombreLocal(local)}.`}
          items={extras}
          estado={estado}
          local={local}
          aplicar={aplicar}
        />
      ) : pestana === "mensajes" ? (
        <AjustesMensajes key={local} estado={estado} local={local} aplicar={aplicar} />
      ) : (
        <AjustesSeguimiento key={local} estado={estado} local={local} hacer={hacer} />
      )}
    </div>
  );
}

type Aplicar = (r: Resultado, texto: string) => string | null;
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
function ListaCatalogo(props: Props) {
  const { estado, local, aplicar, titulo, bajada } = props;
  const esServicio = props.tipo === "servicios";
  const palabra = esServicio ? "servicio" : "adicional";
  const prefijo = esServicio ? "servicio" : "adicional";
  const claves = esServicio ? ["nombre", "descripcion", "precio"] : ["nombre", "precio"];
  const items: (Servicio | Adicional)[] = props.items;
  const ofrecidos = items.filter((x) => x.activo);
  const apagados = items.filter((x) => !x.activo);
  const en = nombreLocal(local);

  const campos = (id: string, x: Partial<Servicio> | null) => [
    { id: `${prefijo}-${id}-nombre`, valor: x?.nombre ?? "", ...NOMBRE },
    ...(esServicio
      ? [{ id: `${prefijo}-${id}-descripcion`, valor: x?.descripcion ?? "", placeholder: "Opcional", ...DESCRIPCION }]
      : []),
    { id: `${prefijo}-${id}-precio`, valor: x ? String(x.precio) : "", placeholder: x ? undefined : "Ej.: 18.000", ...PRECIO },
  ];
  const leer = (valores: string[]) =>
    esServicio ? { nombre: valores[0], descripcion: valores[1], precio: valores[2] } : { nombre: valores[0], precio: valores[1] };

  const editar = (x: Servicio | Adicional, valores: string[]) => {
    const datos = leer(valores);
    const r = esServicio
      ? editarServicio(estado, local, x.id, { descripcion: "", ...datos })
      : editarAdicional(estado, local, x.id, datos);
    return enCampo(aplicar(r, `${datos.nombre.trim()}: guardado.`), r, claves);
  };
  const crear = (valores: string[]) => {
    const datos = leer(valores);
    const r = esServicio ? crearServicio(estado, local, { descripcion: "", ...datos }) : crearAdicional(estado, local, datos);
    return enCampo(aplicar(r, `${datos.nombre.trim()}: se ofrece desde ya en ${en}.`), r, claves);
  };
  const ofrecer = (x: Servicio | Adicional, si: boolean) => {
    const r = esServicio ? ofrecerServicio(estado, local, x.id, si) : ofrecerAdicional(estado, local, x.id, si);
    return aplicar(r, si ? `${x.nombre}: se ofrece otra vez en ${en}.` : `${x.nombre}: ya no se ofrece en ${en}.`);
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
