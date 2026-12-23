import { nombreRol, puedeCambiarLocal, puedeVer, seccionesDelMenu, type Seccion } from "@/lib/acceso";
import { avisosAbiertos } from "@/lib/consultas";
import { TELEFONOS_LOCAL, nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId, Rol } from "@/lib/tipos";
import { IconoClave } from "./CambiarClave";
import { IconoAjustes, IconoAuto, IconoAvisos, IconoCaja, IconoClientes, IconoDetailing, IconoFinanzas, IconoSalir } from "./Iconos";

export type { Seccion };

/** `texto` va en la barra lateral; `corto`, en la barra de abajo del celular (seis en 360 px). Detailing: reunión 16/12, S3. */
export const SECCIONES: { id: Exclude<Seccion, "ajustes">; texto: string; corto: string; Icono: () => React.ReactNode }[] = [
  { id: "mostrador", texto: "Inicio", corto: "Inicio", Icono: IconoAuto },
  { id: "detailing", texto: "Detailing", corto: "Detailing", Icono: IconoDetailing },
  { id: "caja", texto: "Caja", corto: "Caja", Icono: IconoCaja },
  { id: "clientes", texto: "Clientes", corto: "Clientes", Icono: IconoClientes },
  { id: "avisos", texto: "Notificaciones", corto: "Avisos", Icono: IconoAvisos },
  { id: "finanzas", texto: "Finanzas", corto: "Finanzas", Icono: IconoFinanzas },
];

/** El color de cada local: el mismo punto en el selector y la misma línea en el gráfico. */
export const COLOR_LOCAL: Record<LocalId, string> = { 1: "var(--ambar)", 2: "var(--serie-2)" };

const FILA = "flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2 text-left text-[0.9375rem] transition-colors";
const ACTIVA = "bg-hundido font-medium text-tinta shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]";
const QUIETA = "text-tinta-suave hover:bg-superficie hover:text-tinta";

/** La barra de la izquierda en la computadora: el negocio arriba, las secciones y Ajustes abajo de todo. */
export function Lateral(props: {
  estado: Estado;
  local: LocalId;
  seccion: Seccion;
  irA: (s: Seccion) => void;
  cambiarLocal: () => void;
  rol: Rol;
  salir: () => void;
  /** Mientras sale: «Saliendo…» y el botón no se puede tocar. */
  saliendo?: boolean;
  /** «Cambiar mi clave», para cualquiera (onboarding S1). */
  cambiarClave: () => void;
}) {
  const { estado, local, seccion, irA, cambiarLocal, rol, salir, saliendo, cambiarClave } = props;
  // Los pendientes del local en el que se está trabajando.
  const avisos = avisosAbiertos(estado, local).length;
  const menu = seccionesDelMenu(rol);
  const veAjustes = puedeVer(rol, "ajustes");

  return (
    <nav aria-label="Secciones" className="sin-barra hidden min-h-0 flex-col gap-0.5 overflow-y-auto border-r border-borde bg-lateral px-3 py-6 lg:flex 2xl:px-4 bajita:py-4">
      <h1 className="flex items-center gap-2.5 px-2 pb-4 text-[1.1875rem] bajita:pb-3">
        <span aria-hidden className="flex size-5.5 shrink-0 items-center justify-center rounded-md bg-tinta">
          <span className="h-1 w-2.5 rounded-full bg-ambar" />
        </span>
        <span className="min-w-0 leading-tight wrap-anywhere">{estado.negocio}</span>
      </h1>
      {/* El local en el que se está trabajando (S32): todo lo de abajo es de él. */}
      <div className="mb-5 grid gap-2 rounded-xl bg-superficie px-3 py-2.5 ring-1 ring-borde ring-inset bajita:mb-3 bajita:py-2">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="flex items-center gap-2 font-medium">
            <span aria-hidden className="size-2 rounded-full" style={{ background: COLOR_LOCAL[local] }} />
            {nombreLocal(estado, local)}
          </span>
          <span className="font-mono text-[0.8125rem] text-tinta-tenue tabular-nums">
            <span className="sr-only">WhatsApp </span>
            {TELEFONOS_LOCAL[local]}
          </span>
        </p>
        {/* El encargado queda en su local (S10): no puede cambiarlo. */}
        {puedeCambiarLocal(rol) ? (
          <button
            type="button"
            onClick={cambiarLocal}
            className="min-h-8 rounded-[7px] bg-hundido px-2.5 text-sm text-tinta-suave ring-1 ring-borde-fuerte ring-inset transition-colors hover:bg-hundido-hover hover:text-tinta"
          >
            Cambiar de local
          </button>
        ) : null}
      </div>

      {SECCIONES.filter(({ id }) => menu.includes(id)).map(({ id, texto, Icono }) => (
        <button
          key={id}
          type="button"
          aria-current={seccion === id ? "page" : undefined}
          onClick={() => irA(id)}
          className={`${FILA} ${seccion === id ? ACTIVA : QUIETA}`}
        >
          <Icono />
          {texto}
          {id === "avisos" && avisos > 0 ? (
            <span className="ml-auto font-mono text-xs font-normal text-ambar-texto tabular-nums">
              {avisos}
              <span className="sr-only"> pendientes</span>
            </span>
          ) : null}
        </button>
      ))}

      {/* Lo que arma el dueño, abajo de todo: el encargado no lo ve (S10). */}
      {veAjustes ? (
        <button
          type="button"
          aria-current={seccion === "ajustes" ? "page" : undefined}
          onClick={() => irA("ajustes")}
          className={`${FILA} mt-auto ${seccion === "ajustes" ? ACTIVA : QUIETA}`}
        >
          <IconoAjustes />
          Ajustes
        </button>
      ) : null}
      <button type="button" onClick={cambiarClave} className={`${FILA} ${veAjustes ? "" : "mt-auto"} ${QUIETA}`}>
        <IconoClave />
        Cambiar mi clave
      </button>
      <button type="button" onClick={salir} disabled={saliendo} className={`${FILA} ${QUIETA}`}>
        <IconoSalir />
        {saliendo ? "Saliendo…" : "Salir"}
        <span className="ml-auto min-w-0 truncate text-xs text-tinta-tenue">{nombreRol(rol, estado)}</span>
      </button>
    </nav>
  );
}
