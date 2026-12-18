import { useState } from "react";
import { clavesDe } from "@/lib/acceso";
import { probar, type Pedido } from "@/lib/comandos";
import { nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import type { Hacer } from "./Demo";
import { AjustesAccesos } from "./AjustesAccesos";
import { AjustesCuentas } from "./AjustesCuentas";
import { AjustesCupos } from "./AjustesCupos";
import { AjustesHorario } from "./AjustesHorario";
import { AjustesMensajes } from "./AjustesMensajes";
import { AjustesNegocio } from "./AjustesNegocio";
import { AjustesSeguimiento } from "./AjustesSeguimiento";
import { Pestanas } from "./Pestanas";
import { ListaCatalogo } from "./ListaCatalogo";

type Pestana = "servicios" | "adicionales" | "horario" | "cupos" | "cuentas" | "mensajes" | "seguimiento" | "accesos";

/** Lo que arma el dueño en cada local: qué incluye cada servicio, cuánto sale, el horario y los lugares, las cuentas de transferencia, los mensajes, el seguimiento y las claves. */
export function PantallaAjustes({ estado, local, hacer }: { estado: Estado; local: LocalId; hacer: Hacer }) {
  const [pestana, setPestana] = useState<Pestana>("servicios");
  const { servicios, extras } = estado.locales[local].catalogo;

  // Valida contra el estado de ahora; si está bien, lo aplica y avisa. Si no, devuelve el error.
  const aplicar = (pedido: Pedido, texto: string) => {
    const r = probar(estado, pedido);
    if (!r.ok) return Object.values(r.errores).find(Boolean) ?? "Revisá los datos.";
    hacer(pedido, { texto });
    return null;
  };

  return (
    <div className="arranque max-w-4xl">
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
          { id: "accesos", texto: "Accesos" },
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
      ) : pestana === "horario" ? (
        <AjustesHorario key={local} estado={estado} local={local} aplicar={aplicar} />
      ) : pestana === "cupos" ? (
        <AjustesCupos key={local} estado={estado} local={local} aplicar={aplicar} />
      ) : pestana === "cuentas" ? (
        <AjustesCuentas estado={estado} hacer={hacer} />
      ) : pestana === "mensajes" ? (
        <>
          <AjustesNegocio estado={estado} aplicar={aplicar} />
          <AjustesMensajes key={local} estado={estado} local={local} aplicar={aplicar} />
        </>
      ) : pestana === "accesos" ? (
        <AjustesAccesos key={JSON.stringify(clavesDe(estado))} estado={estado} hacer={hacer} />
      ) : (
        <AjustesSeguimiento key={local} estado={estado} local={local} hacer={hacer} />
      )}
    </div>
  );
}
