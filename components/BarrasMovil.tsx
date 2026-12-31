import { puedeCambiarLocal, puedeVer, type Seccion } from "@/lib/acceso";
import type { Rol } from "@/lib/tipos";
import { toques } from "@/lib/toques";
import { IconoAuto, IconoAvisos, IconoCaja, IconoCambiar, IconoClientes, IconoDetailing, IconoMas } from "./Iconos";
import { EnMenu, Menu, SECCIONES } from "./Lateral";

/** Arriba, en el celular: el local y, detrás de «⋯», lo que no está en la barra de abajo. */
export function CabeceraMovil(props: {
  /** El nombre del local («Local 1» o el que le puso el dueño). */
  lugar: string;
  seccion: Seccion;
  irA: (v: Seccion) => void;
  cambiarLocal: () => void;
  rol: Rol;
  /** El nombre de quien entró. */
  usuario: string | null;
  salir: () => void;
  /** Mientras sale: «Saliendo…» y el botón no se puede tocar. */
  saliendo?: boolean;
  /** «Cambiar mi clave» (onboarding S1). */
  cambiarClave: () => void;
}) {
  const { lugar, seccion, irA, cambiarLocal, rol, usuario, salir, saliendo, cambiarClave } = props;
  const NOMBRE = "min-w-0 truncate font-titulo text-xl font-semibold";
  return (
    <header className="flex min-h-13 items-center justify-between gap-3 pr-1.5 pl-4 lg:hidden">
      {puedeCambiarLocal(rol) ? (
        <button type="button" onClick={cambiarLocal} title="Cambiar de local" className="flex min-h-11 min-w-0 items-center gap-1.5">
          <span className={NOMBRE}>{lugar}</span>
          <IconoCambiar />
        </button>
      ) : (
        <p className={NOMBRE}>{lugar}</p>
      )}
      {saliendo ? <span role="status" className="pr-3 text-tinta-suave">Saliendo…</span> : null}
      <button type="button" popoverTarget="menu-mas" disabled={saliendo} aria-label="Más opciones" className={`grid size-11 shrink-0 place-items-center rounded-[10px] text-tinta-suave ${saliendo ? "hidden" : ""}`}>
        <IconoMas />
      </button>
      <Menu id="menu-mas" donde="top-13 right-2">
        {SECCIONES.filter(({ id }) => (id === "finanzas" || id === "ajustes") && puedeVer(rol, id)).map(({ id, texto }) => (
          <EnMenu key={id} menu="menu-mas" alTocar={() => irA(id)} actual={seccion === id}>{texto}</EnMenu>
        ))}
        {usuario ? <p className="px-3 pt-3 pb-1 text-sm text-tinta-suave">{usuario}</p> : null}
        <EnMenu menu="menu-mas" alTocar={cambiarClave}>Cambiar mi clave</EnMenu>
        <EnMenu menu="menu-mas" alTocar={salir}>Salir</EnMenu>
      </Menu>
    </header>
  );
}

const ICONO: Partial<Record<Seccion, () => React.ReactNode>> = {
  mostrador: IconoAuto,
  detailing: IconoDetailing,
  caja: IconoCaja,
  clientes: IconoClientes,
  avisos: IconoAvisos,
};

/** Abajo, en el celular: las cinco secciones de todos los días, con los avisos pendientes. */
export function NavegacionMovil({ vista, irA, pendientes }: { vista: Seccion; irA: (v: Seccion) => void; pendientes: number }) {
  return (
    <nav aria-label="Principal" className="grid grid-cols-5 bg-lateral pb-[env(safe-area-inset-bottom)] lg:hidden">
      {SECCIONES.map(({ id, texto }) => {
        const Icono = ICONO[id];
        return Icono ? (
          <button
            key={id}
            type="button"
            aria-current={vista === id ? "page" : undefined}
            // El segundo toque de «Cargar vehículo» cae acá al cerrarse la hoja (QA total, S3).
            onClick={(ev) => {
              if (toques.vale(ev.timeStamp)) irA(id);
            }}
            className={`relative grid min-h-14 min-w-0 content-center justify-items-center gap-0.5 text-xs ${vista === id ? "text-tinta" : "text-tinta-suave"}`}
          >
            <Icono />
            {texto}
            {id === "avisos" && pendientes > 0 ? (
              <span className="absolute top-1 left-[calc(50%+0.75rem)] text-sm leading-4 font-medium text-ambar-texto tabular-nums">
                {pendientes}
                <span className="sr-only"> pendientes</span>
              </span>
            ) : null}
          </button>
        ) : null;
      })}
    </nav>
  );
}
