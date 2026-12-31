import { useEffect, useRef } from "react";
import type { Pedido } from "@/lib/comandos";
import { SERVICIO_DETAILING } from "@/lib/detailing";
import { MINUTOS_SIN_DATO, minutosDeLavado, nombreLocal } from "@/lib/negocio";
import type { Errores } from "@/lib/probar-todos";
import type { Adicional, Estado, LocalId, Servicio } from "@/lib/tipos";
import { FilaCatalogo, FormularioCatalogo, type DatosItem, type Item, type Lugar } from "./FilaCatalogo";

/** Lo que está abierto cuando se agrega uno. */
export const NUEVO = "nuevo";
/** El botón «Agregar…» de Ajustes: ahí vuelve el foco al cerrar el formulario. */
export const ID_AGREGAR = "agregar-al-catalogo";

type Props = {
  estado: Estado;
  local: LocalId;
  aplicar: (pedidos: Pedido[], texto: string) => Errores | null;
  /** El id del que se edita, `NUEVO` o ninguno: de a uno. */
  abierto: string | null;
  abrir: (id: string | null) => void;
} & ({ tipo: "servicios"; items: Servicio[] } | { tipo: "adicionales"; items: Adicional[] });

/**
 * Alta, baja y modificación de los servicios o adicionales del local donde estás
 * (S37). Lo que no se ofrece va al final, y se puede volver a ofrecer.
 */
export function ListaCatalogo(props: Props) {
  const { estado, local, aplicar, abierto, abrir } = props;
  const esServicio = props.tipo === "servicios";
  const prefijo = esServicio ? "servicio" : "adicional";
  const items: Item[] = props.items;
  const enOrden = [...items.filter((x) => x.activo), ...items.filter((x) => !x.activo)];
  const en = nombreLocal(estado, local);
  /** Lo que tarda hoy, guardado o de arranque. El detailing y los adicionales no llevan. */
  const minutosDe = (x: Item) =>
    esServicio && x.id !== SERVICIO_DETAILING ? minutosDeLavado(estado.locales[local].catalogo, x.id) : undefined;

  const seVen = items.filter((x) => x.activo);
  const lugarDe = (x: Item): Lugar | undefined =>
    x.activo && seVen.length > 1 ? { actual: seVen[seVen.indexOf(x) - 1]?.id ?? "", otros: seVen.filter((o) => o !== x) } : undefined;

  // Al cerrar el formulario, el foco vuelve a la fila (o al botón) que lo abrió.
  const previo = useRef(abierto);
  useEffect(() => {
    if (previo.current !== null && abierto === null) document.getElementById(previo.current === NUEVO ? ID_AGREGAR : `${prefijo}-${previo.current}`)?.focus();
    previo.current = abierto;
  }, [abierto, prefijo]);

  const cerrar = () => abrir(null);
  /** Manda solo lo que cambió: lo demás, como lo tenga guardado cualquier equipo (QA total, S21). */
  const editar = (x: Item, { nombre }: DatosItem, { lugar, ...datos }: Partial<DatosItem>) => {
    const pedidos: Pedido[] = [];
    if (Object.keys(datos).length > 0) {
      pedidos.push(esServicio ? { tipo: "editarServicio", datos: { local, servicio: x.id, datos } } : { tipo: "editarAdicional", datos: { local, extra: x.id, datos } });
    }
    if (lugar !== undefined) {
      const despuesDe = lugar || null;
      pedidos.push(esServicio ? { tipo: "moverServicio", datos: { local, servicio: x.id, despuesDe } } : { tipo: "moverAdicional", datos: { local, extra: x.id, despuesDe } });
    }
    return aplicar(pedidos, `${nombre.trim()}: guardado.`);
  };
  const crear = (datos: DatosItem) => {
    const { nombre, precio } = datos;
    const pedido: Pedido = esServicio
      ? { tipo: "crearServicio", datos: { local, datos } }
      : { tipo: "crearAdicional", datos: { local, datos: { nombre, precio } } };
    return aplicar([pedido], `${nombre.trim()}: se ofrece desde ya en ${en}.`);
  };
  const ofrecer = (x: Item, si: boolean) => {
    const pedido: Pedido = esServicio
      ? { tipo: "ofrecerServicio", datos: { local, servicio: x.id, ofrecer: si } }
      : { tipo: "ofrecerAdicional", datos: { local, extra: x.id, ofrecer: si } };
    return aplicar([pedido], si ? `${x.nombre}: se ofrece otra vez en ${en}.` : `${x.nombre}: ya no se ofrece en ${en}.`);
  };

  return (
    <section aria-label={esServicio ? "Servicios" : "Adicionales"}>
      {abierto === NUEVO ? (
        <FormularioCatalogo prefijo={`${prefijo}-${NUEVO}`} item={null} conDescripcion={esServicio} minutos={esServicio ? MINUTOS_SIN_DATO : undefined} boton={`Agregar ${prefijo}`} guardar={crear} cerrar={cerrar} />
      ) : null}
      <ul className="grid gap-0.5">
        {enOrden.map((x) => (
          <li key={x.id}>
            {abierto === x.id ? (
              <FormularioCatalogo
                prefijo={`${prefijo}-${x.id}`}
                item={x}
                conDescripcion={esServicio}
                minutos={minutosDe(x)}
                boton="Guardar cambios"
                guardar={(datos, cambios) => editar(x, datos, cambios)}
                cerrar={cerrar}
                lugar={lugarDe(x)}
                accion={{ texto: x.activo ? "Dejar de ofrecer" : "Volver a ofrecer", hacer: () => ofrecer(x, !x.activo) }}
              />
            ) : (
              <FilaCatalogo id={`${prefijo}-${x.id}`} item={x} conDescripcion={esServicio} minutos={minutosDe(x)} abrir={() => abrir(x.id)} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
