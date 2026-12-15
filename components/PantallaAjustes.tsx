import { useState } from "react";
import { editarAdicional, editarServicio } from "@/lib/acciones";
import { EXTRAS, EXTRAS_EN_ORDEN, SERVICIOS, SERVICIOS_EN_ORDEN, nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import type { Hacer } from "./Demo";
import { AjustesMensajes } from "./AjustesMensajes";
import { AjustesSeguimiento } from "./AjustesSeguimiento";
import { FilaAjuste } from "./FilaAjuste";
import { Pestanas } from "./Pestanas";

type Pestana = "servicios" | "adicionales" | "mensajes" | "seguimiento";
type Resultado = { ok: true; estado: Estado } | { ok: false; errores: Record<string, string | undefined> };

const LISTA = "mt-5 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde";
const PRECIO = { rotulo: "Precio", ancho: "w-36", numerico: true, max: 12 };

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
        <section aria-labelledby="ajustes-servicios">
          <h2 id="ajustes-servicios" className="text-xl font-medium">Servicios</h2>
          <p className="mt-1 text-tinta-suave">
            Lo que incluye cada uno y cuánto sale en {nombreLocal(local)}. Un precio nuevo vale para los autos que se carguen después.
          </p>
          <ul className={LISTA}>
            {SERVICIOS_EN_ORDEN.map((id) => (
              <FilaAjuste
                key={`${local}-${id}-${servicios[id].precio}-${servicios[id].descripcion}`}
                titulo={SERVICIOS[id].nombre}
                campos={[
                  { id: `servicio-${id}-descripcion`, rotulo: "Qué incluye", valor: servicios[id].descripcion, max: 120 },
                  { id: `servicio-${id}-precio`, valor: String(servicios[id].precio), ...PRECIO },
                ]}
                guardar={([descripcion, precio]) =>
                  aplicar(editarServicio(estado, local, id, { descripcion, precio }), `${SERVICIOS[id].nombre}: guardado.`)
                }
              />
            ))}
          </ul>
        </section>
      ) : pestana === "adicionales" ? (
        <section aria-labelledby="ajustes-adicionales">
          <h2 id="ajustes-adicionales" className="text-xl font-medium">Adicionales</h2>
          <p className="mt-1 text-tinta-suave">Se suman a cualquier servicio. Los precios de {nombreLocal(local)}.</p>
          <ul className={LISTA}>
            {EXTRAS_EN_ORDEN.map((id) => (
              <FilaAjuste
                key={`${local}-${id}-${extras[id].precio}`}
                titulo={EXTRAS[id].nombre}
                campos={[{ id: `adicional-${id}-precio`, valor: String(extras[id].precio), ...PRECIO }]}
                guardar={([precio]) => aplicar(editarAdicional(estado, local, id, precio), `${EXTRAS[id].nombre}: guardado.`)}
              />
            ))}
          </ul>
        </section>
      ) : pestana === "mensajes" ? (
        <AjustesMensajes key={local} estado={estado} local={local} aplicar={aplicar} />
      ) : (
        <AjustesSeguimiento key={local} estado={estado} local={local} hacer={hacer} />
      )}
    </div>
  );
}
