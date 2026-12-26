import { useState } from "react";
import { probar, type Pedido } from "@/lib/comandos";
import { nombreLocal } from "@/lib/negocio";
import { avisoDeFallidas } from "@/lib/sincronizacion/conexion";
import type { Estado, LocalId } from "@/lib/tipos";
import type { Hacer } from "./tipos-app";
import { AjustesCuentas } from "./AjustesCuentas";
import { AjustesCupos } from "./AjustesCupos";
import { AjustesHorario } from "./AjustesHorario";
import { AjustesMensajes } from "./AjustesMensajes";
import { AjustesNegocio } from "./AjustesNegocio";
import { AjustesSeguimiento } from "./AjustesSeguimiento";
import { AjustesUsuarios } from "./AjustesUsuarios";
import { Pestanas } from "./Pestanas";
import { ListaCatalogo } from "./ListaCatalogo";

type Pestana = "servicios" | "adicionales" | "horario" | "cupos" | "cuentas" | "mensajes" | "seguimiento" | "usuarios";

/** Lo que arma el dueño en cada local: qué incluye cada servicio, cuánto sale, el horario y los lugares, las cuentas de transferencia, los mensajes, el seguimiento y los usuarios. */
export function PantallaAjustes({ estado, local, hacer, cambiarClave, limpiarNovedad }: { estado: Estado; local: LocalId; hacer: Hacer; cambiarClave: () => void; limpiarNovedad: () => void }) {
  const [pestana, setPestana] = useState<Pestana>("servicios");
  const { servicios, extras } = estado.locales[local].catalogo;

  // Valida contra el estado de ahora; si está bien, lo aplica y avisa. Si no, saca la confirmación anterior (QA final, S10) y devuelve el error.
  const aplicar = (pedido: Pedido, texto: string) => {
    const r = probar(estado, pedido);
    if (!r.ok) {
      limpiarNovedad();
      return Object.values(r.errores).find(Boolean) ?? "Revisá los datos.";
    }
    hacer(pedido, { texto });
    return null;
  };

  // Cambios que el servidor aceptó y ya no pudo volver a aplicar: siguen guardados, pero el dueño tiene que saberlo.
  const fallidas = avisoDeFallidas(estado);

  return (
    <div className="arranque max-w-4xl">
      {fallidas ? (
        <p role="alert" className="mb-4 rounded-md border border-borde bg-lateral px-4 py-2 text-sm font-medium text-error">
          {fallidas}
        </p>
      ) : null}
      <Pestanas
        rotulo="Ajustes"
        activa={pestana}
        alElegir={setPestana}
        pestanas={[
          { id: "servicios", texto: "Servicios" },
          { id: "adicionales", texto: "Adicionales" },
          { id: "horario", texto: "Horario y lugares" },
          { id: "cupos", texto: "Cupos" },
          { id: "cuentas", texto: "Cuentas" },
          { id: "mensajes", texto: "Mensajes" },
          { id: "seguimiento", texto: "Seguimiento" },
          { id: "usuarios", texto: "Usuarios" },
        ]}
      />

      {pestana === "servicios" ? (
        <ListaCatalogo
          key={`servicios-${local}`}
          tipo="servicios"
          titulo={`Servicios de ${nombreLocal(estado, local)}`}
          bajada={`Lo que se ofrece al cargar un auto en ${nombreLocal(estado, local)}. Un precio nuevo vale para los autos que se carguen después: lo ya cargado guarda su importe.`}
          items={servicios}
          estado={estado}
          local={local}
          aplicar={aplicar}
        />
      ) : pestana === "adicionales" ? (
        <ListaCatalogo
          key={`adicionales-${local}`}
          tipo="adicionales"
          titulo={`Adicionales de ${nombreLocal(estado, local)}`}
          bajada={`Se suman a cualquier servicio. Los precios de ${nombreLocal(estado, local)}.`}
          items={extras}
          estado={estado}
          local={local}
          aplicar={aplicar}
        />
      ) : pestana === "horario" ? (
        <AjustesHorario key={local} estado={estado} local={local} aplicar={aplicar} />
      ) : pestana === "cupos" ? (
        <AjustesCupos key={local} estado={estado} local={local} aplicar={aplicar} />
      ) : pestana === "cuentas" ? (
        <AjustesCuentas estado={estado} hacer={hacer} limpiarNovedad={limpiarNovedad} />
      ) : pestana === "mensajes" ? (
        <>
          <AjustesNegocio estado={estado} aplicar={aplicar} />
          <AjustesMensajes key={local} estado={estado} local={local} aplicar={aplicar} />
        </>
      ) : pestana === "usuarios" ? (
        <AjustesUsuarios estado={estado} cambiarClave={cambiarClave} />
      ) : (
        <AjustesSeguimiento key={local} estado={estado} local={local} hacer={hacer} limpiarNovedad={limpiarNovedad} />
      )}
    </div>
  );
}
