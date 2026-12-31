import { useState } from "react";
import { veTodo } from "@/lib/acceso";
import type { Pedido } from "@/lib/comandos";
import { erroresDe } from "@/lib/probar-todos";
import { avisoDeFallidas } from "@/lib/sincronizacion/conexion";
import type { Estado, LocalId, Rol } from "@/lib/tipos";
import { toques } from "@/lib/toques";
import type { Hacer } from "./tipos-app";
import { AjustesCuentas } from "./AjustesCuentas";
import { AjustesLocal } from "./AjustesLocal";
import { AjustesMensajes } from "./AjustesMensajes";
import { AjustesSeguimiento } from "./AjustesSeguimiento";
import { AjustesUsuarios } from "./AjustesUsuarios";
import { Pestanas } from "./Pestanas";
import { ID_AGREGAR, ListaCatalogo, NUEVO } from "./ListaCatalogo";
import { useOcupado } from "./usarOcupado";

const PESTANAS = [
  { id: "servicios", texto: "Servicios" },
  { id: "adicionales", texto: "Adicionales" },
  { id: "local", texto: "Local" },
  { id: "cuentas", texto: "Cuentas" },
  { id: "mensajes", texto: "Mensajes" },
  { id: "seguimiento", texto: "Seguimiento" },
  { id: "usuarios", texto: "Usuarios" },
] as const;
type Pestana = (typeof PESTANAS)[number]["id"];

/** Lo que arma el dueño, o el encargado en el suyo, en cada local: los servicios y sus precios, el horario y los cupos, las cuentas de transferencia, los mensajes, el seguimiento y (solo el dueño) los usuarios. */
export function PantallaAjustes({ estado, local, rol, hacer, cambiarClave, limpiarNovedad }: { estado: Estado; local: LocalId; rol: Rol; hacer: Hacer; cambiarClave: () => void; limpiarNovedad: () => void }) {
  const [pestana, setPestana] = useState<Pestana>("servicios");
  /** El servicio o adicional que se edita: de a uno. */
  const [abierto, setAbierto] = useState<string | null>(null);
  useOcupado("formulario", abierto !== null);
  const { servicios, extras } = estado.locales[local].catalogo;

  // Prueba todos los pedidos contra el estado de ahora; si están bien, los manda y avisa. Si no, saca la confirmación anterior (QA final, S10) y devuelve los errores.
  const aplicar = (pedidos: Pedido[], texto: string) => {
    const errores = erroresDe(estado, pedidos);
    if (errores) {
      limpiarNovedad();
      return errores;
    }
    pedidos.forEach((pedido) => hacer(pedido, { texto }));
    return null;
  };

  // Cambios que el servidor aceptó y ya no pudo volver a aplicar: siguen guardados, pero el dueño tiene que saberlo.
  const fallidas = avisoDeFallidas(estado);
  const agregar = pestana === "servicios" ? "Agregar servicio" : pestana === "adicionales" ? "Agregar adicional" : null;
  const lista = { estado, local, aplicar, abierto, abrir: setAbierto };

  return (
    <div className="arranque mx-auto max-w-[90rem]">
      {fallidas ? (
        <p role="alert" className="mb-4 font-medium text-error">
          {fallidas}
        </p>
      ) : null}
      {/* Con alto fijo: al aparecer o irse el botón, lo de abajo no salta. */}
      <div className="mb-2 flex min-h-12 items-center justify-between gap-3">
        <h1 className="titulo-pantalla">Ajustes</h1>
        {agregar && abierto !== NUEVO ? (
          <button
            id={ID_AGREGAR}
            type="button"
            onClick={(ev) => {
              if (toques.abrir(ev.timeStamp)) setAbierto(NUEVO);
            }}
            className="boton boton-fuerte"
          >
            {agregar}
          </button>
        ) : null}
      </div>
      <Pestanas
        rotulo="Ajustes"
        activa={pestana}
        alElegir={(p) => {
          setPestana(p);
          setAbierto(null);
        }}
        pestanas={veTodo(rol) ? PESTANAS : PESTANAS.filter((p) => p.id !== "usuarios")}
      />

      {pestana === "servicios" ? (
        <ListaCatalogo key="servicios" tipo="servicios" items={servicios} {...lista} />
      ) : pestana === "adicionales" ? (
        <ListaCatalogo key="adicionales" tipo="adicionales" items={extras} {...lista} />
      ) : pestana === "local" ? (
        <AjustesLocal key={local} estado={estado} local={local} aplicar={aplicar} />
      ) : pestana === "cuentas" ? (
        <AjustesCuentas estado={estado} hacer={hacer} limpiarNovedad={limpiarNovedad} />
      ) : pestana === "mensajes" ? (
        <AjustesMensajes key={local} estado={estado} local={local} aplicar={aplicar} />
      ) : pestana === "usuarios" ? (
        <AjustesUsuarios estado={estado} cambiarClave={cambiarClave} />
      ) : (
        <AjustesSeguimiento key={local} estado={estado} local={local} hacer={hacer} limpiarNovedad={limpiarNovedad} />
      )}
    </div>
  );
}
