import { puedeCambiarLocal, puedeVer, seccionesDelMenu } from "@/lib/acceso";
import type { LocalId, Rol } from "@/lib/tipos";
import { IconoClave } from "./CambiarClave";
import { IconoAjustes, IconoSalir } from "./Iconos";
import { COLOR_LOCAL, SECCIONES, type Seccion } from "./Lateral";

const ARRIBA = "flex size-11 shrink-0 items-center justify-center rounded-lg text-tinta-suave aria-[current=page]:bg-hundido aria-[current=page]:text-tinta";

/** Arriba, en el celular: el negocio, el local, Ajustes (solo el dueño) o «Cambiar mi clave», y Salir. */
export function CabeceraMovil(props: {
  negocio: string;
  local: LocalId;
  /** El nombre del local («Local 1» o el que le puso el dueño). */
  lugar: string;
  seccion: Seccion;
  irA: (v: Seccion) => void;
  cambiarLocal: () => void;
  rol: Rol;
  salir: () => void;
  /** Mientras sale: «Saliendo…» y el botón no se puede tocar. */
  saliendo?: boolean;
  /** «Cambiar mi clave» (onboarding S1). El dueño la tiene en Ajustes → Usuarios: en 360 px no entra otro botón. */
  cambiarClave: () => void;
}) {
  const { negocio, local, lugar, seccion: izquierda, irA, cambiarLocal, rol, salir, saliendo, cambiarClave } = props;
  return (
    <header className="flex items-center gap-x-2.5 max-[400px]:gap-x-1 border-b border-borde bg-lateral px-4 py-1.5 lg:hidden">
      <h1 className="flex shrink items-center gap-2.5 text-[1.0625rem]">
        {/* En 360 px el nombre necesita el lugar del logo: «Lavadero Sierras» entra en dos renglones, cortando entre palabras y nunca adentro de una. */}
        <span aria-hidden className="flex size-5.5 shrink-0 items-center justify-center rounded-md bg-tinta max-[400px]:hidden">
          <span className="h-1 w-2.5 rounded-full bg-ambar" />
        </span>
        <span className="line-clamp-2 leading-tight">{negocio}</span>
      </h1>
      {/* El local, en corto: «Local N · Cambiar». El encargado no lo cambia (S10). Un nombre largo se corta con «…» y no empuja «Salir» afuera (QA final, S5). */}
      <p className="flex min-w-0 items-center gap-1.5 text-sm whitespace-nowrap">
        <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: COLOR_LOCAL[local] }} />
        <span className="truncate" title={lugar}>{lugar}</span>
      </p>
      {puedeCambiarLocal(rol) ? (
        <button
          type="button"
          onClick={cambiarLocal}
          className="flex min-h-11 shrink-0 items-center px-1 max-[400px]:px-0.5 text-sm whitespace-nowrap text-tinta-suave underline decoration-borde-fuerte underline-offset-4"
        >
          Cambiar<span className="sr-only"> de local</span>
        </button>
      ) : null}
      {/* Ajustes es del dueño: va arriba, con ícono, y el nombre lo dice el lector de pantalla. */}
      <span className="ml-auto flex shrink-0">
        {puedeVer(rol, "ajustes") ? (
          <button type="button" onClick={() => irA("ajustes")} aria-current={izquierda === "ajustes" ? "page" : undefined} aria-label="Ajustes" title="Ajustes" className={ARRIBA}>
            <IconoAjustes />
          </button>
        ) : (
          <button type="button" onClick={cambiarClave} aria-label="Cambiar mi clave" title="Cambiar mi clave" className={ARRIBA}>
            <IconoClave />
          </button>
        )}
        <button type="button" onClick={salir} disabled={saliendo} aria-label={saliendo ? "Saliendo…" : "Salir"} title={saliendo ? "Saliendo…" : "Salir"} className={ARRIBA}>
          <IconoSalir />
        </button>
      </span>
    </header>
  );
}

/** Abajo, en el celular: las secciones que ve cada uno, con los pendientes de Notificaciones. */
export function NavegacionMovil({ vista, irA, pendientes, rol }: { vista: Seccion; irA: (v: Seccion) => void; pendientes: number; rol: Rol }) {
  const menu = seccionesDelMenu(rol);
  const secciones = SECCIONES.filter((v) => menu.includes(v.id));
  return (
    <nav aria-label="Principal" className={`grid border-t border-borde bg-lateral pb-[env(safe-area-inset-bottom)] lg:hidden ${secciones.length === 6 ? "grid-cols-6" : "grid-cols-5"}`}>
      {secciones.map((v) => (
        <button
          key={v.id}
          type="button"
          aria-current={vista === v.id ? "page" : undefined}
          onClick={() => irA(v.id)}
          className={`relative grid min-h-14 min-w-0 content-center justify-items-center gap-0.5 border-t-2 text-xs max-[400px]:text-[0.6875rem] ${vista === v.id ? "border-tinta text-tinta" : "border-transparent text-tinta-suave"}`}
        >
          <v.Icono />
          {v.corto}
          {v.id === "avisos" && pendientes > 0 ? (
            <span className="absolute top-1 right-[calc(50%-1.375rem)] rounded-full bg-ambar px-1.5 font-mono text-[0.6875rem] leading-4 text-sobre-ambar tabular-nums">
              {pendientes}
              <span className="sr-only"> pendientes</span>
            </span>
          ) : null}
        </button>
      ))}
    </nav>
  );
}
