import { useState } from "react";
import { nombreRol, puedeCambiarLocal, seccionesDelMenu, type Seccion } from "@/lib/acceso";
import { avisosAbiertos } from "@/lib/consultas";
import { nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId, Rol } from "@/lib/tipos";
import { toques } from "@/lib/toques";
import { IconoCambiar } from "./Iconos";
import { useOcupado } from "./usarOcupado";

export type { Seccion };

/** Las secciones, en el orden del menú. */
export const SECCIONES: { id: Seccion; texto: string }[] = [
  { id: "mostrador", texto: "Inicio" },
  { id: "detailing", texto: "Detailing" },
  { id: "caja", texto: "Caja" },
  { id: "clientes", texto: "Clientes" },
  { id: "avisos", texto: "Avisos" },
  { id: "finanzas", texto: "Finanzas" },
  { id: "ajustes", texto: "Ajustes" },
];

/** El color de cada local en el gráfico. */
export const COLOR_LOCAL: Record<LocalId, string> = { 1: "var(--ambar)", 2: "var(--serie-2)" };

const FILA = "flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left transition-colors hover:bg-superficie";
const QUIETA = "text-tinta-suave";

/**
 * Un menú que se cierra solo al tocar afuera o con Esc (`popover` del
 * navegador, que también devuelve el foco). `donde`: su lugar en la pantalla.
 */
export function Menu({ id, donde, children }: { id: string; donde: string; children: React.ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  useOcupado("menu", abierto);
  return (
    <div id={id} popover="auto" onToggle={(ev) => setAbierto(ev.newState === "open")} className={`fixed inset-auto m-0 min-w-52 rounded-xl bg-hundido p-1.5 text-tinta shadow-[0_8px_24px_rgb(0_0_0/0.5)] ${donde}`}>
      {children}
    </div>
  );
}

/** Un renglón de un `Menu`: hace lo suyo y lo cierra. */
export const EnMenu = ({ menu, alTocar, actual = false, children }: { menu: string; alTocar: () => void; actual?: boolean; children: React.ReactNode }) => (
  <button
    type="button"
    popoverTarget={menu}
    popoverTargetAction="hide"
    onClick={alTocar}
    aria-current={actual ? "page" : undefined}
    className="flex min-h-11 w-full items-center rounded-lg px-3 text-left hover:bg-hundido-hover aria-[current=page]:bg-hundido-hover"
  >
    {children}
  </button>
);

/** El menú de la computadora: el local arriba, las secciones y, abajo de todo, Ajustes y la cuenta. Solo texto. */
export function Lateral(props: {
  estado: Estado;
  local: LocalId;
  seccion: Seccion;
  irA: (s: Seccion) => void;
  cambiarLocal: () => void;
  rol: Rol;
  /** El nombre de quien entró; `null` si todavía no se sabe (sin internet). */
  usuario: string | null;
  salir: () => void;
  /** Mientras sale: «Saliendo…» y el botón no se puede tocar. */
  saliendo?: boolean;
  /** «Cambiar mi clave», para cualquiera (onboarding S1). */
  cambiarClave: () => void;
}) {
  const { estado, local, seccion, irA, cambiarLocal, rol, usuario, salir, saliendo, cambiarClave } = props;
  const avisos = avisosAbiertos(estado, local).length;
  const menu = seccionesDelMenu(rol);
  const LUGAR = "mb-5 flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left font-titulo text-lg leading-tight font-semibold bajita:mb-3";

  return (
    <nav aria-label="Principal" className="sin-barra hidden min-h-0 flex-col gap-0.5 overflow-y-auto bg-lateral px-3 pt-6 pb-4 lg:flex bajita:pt-4">
      {/* Todo lo de abajo es de este local (S32). El encargado queda en el suyo (S10). */}
      {puedeCambiarLocal(rol) ? (
        <button type="button" onClick={cambiarLocal} title="Cambiar de local" className={`${LUGAR} hover:bg-superficie`}>
          <span className="min-w-0 wrap-anywhere">{nombreLocal(estado, local)}</span>
          <IconoCambiar />
        </button>
      ) : (
        <p className={`${LUGAR} wrap-anywhere`}>{nombreLocal(estado, local)}</p>
      )}
      {SECCIONES.filter(({ id }) => menu.includes(id)).map(({ id, texto }) => (
        <button
          key={id}
          type="button"
          aria-current={seccion === id ? "page" : undefined}
          onClick={(ev) => {
            if (toques.vale(ev.timeStamp)) irA(id);
          }}
          className={`${FILA} ${id === "ajustes" ? "mt-auto" : ""} ${seccion === id ? "bg-hundido text-tinta" : QUIETA}`}
        >
          {texto}
          {id === "avisos" && avisos > 0 ? (
            <span className="ml-auto text-ambar-texto tabular-nums">
              {avisos}
              <span className="sr-only"> pendientes</span>
            </span>
          ) : null}
        </button>
      ))}
      <button
        type="button"
        popoverTarget="menu-cuenta"
        disabled={saliendo}
        title={`${nombreRol(rol, estado)}. Cambiar la clave o salir`}
        className={`${FILA} ${QUIETA} ${menu.includes("ajustes") ? "" : "mt-auto"}`}
      >
        <span className="min-w-0 truncate">{saliendo ? "Saliendo…" : (usuario ?? "Mi cuenta")}</span>
      </button>
      <Menu id="menu-cuenta" donde="bottom-16 left-3">
        <EnMenu menu="menu-cuenta" alTocar={cambiarClave}>Cambiar mi clave</EnMenu>
        <EnMenu menu="menu-cuenta" alTocar={salir}>Salir</EnMenu>
      </Menu>
    </nav>
  );
}
