import { nombreLocal } from "@/lib/negocio";
import type { LocalId } from "@/lib/tipos";
import { IconoAjustes, IconoFinanzas } from "./Iconos";
import { COLOR_LOCAL, SECCIONES, type Seccion } from "./Lateral";

/** En 360 px entran cinco: con Agenda, Finanzas pasa a la cabecera, al lado de Ajustes (S11). */
const EN_LA_BARRA = SECCIONES.filter((s) => s.id !== "finanzas");
const ARRIBA = "flex size-11 shrink-0 items-center justify-center rounded-lg text-tinta-suave aria-[current=page]:bg-hundido aria-[current=page]:text-tinta";

/** Arriba, en el celular: el negocio, el local, Finanzas y Ajustes. */
export function CabeceraMovil(props: { negocio: string; local: LocalId; seccion: Seccion; irA: (v: Seccion) => void; cambiarLocal: () => void }) {
  const { negocio, local, seccion: izquierda, irA, cambiarLocal } = props;
  return (
    <header className="flex items-center gap-x-2.5 border-b border-borde bg-lateral px-4 py-1.5 lg:hidden">
      <h1 className="flex min-w-0 shrink items-center gap-2.5 text-[1.0625rem]">
        {/* En 360 px el nombre necesita el lugar del logo: «Lavadero Sierras» entra en dos renglones. */}
        <span aria-hidden className="flex size-5.5 shrink-0 items-center justify-center rounded-md bg-tinta max-[400px]:hidden">
          <span className="h-1 w-2.5 rounded-full bg-ambar" />
        </span>
        <span className="line-clamp-2 min-w-0 leading-tight wrap-break-word">{negocio}</span>
      </h1>
      {/* El local, en corto: «Local N · Cambiar». */}
      <p className="flex shrink-0 items-center gap-1.5 text-sm whitespace-nowrap">
        <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: COLOR_LOCAL[local] }} />
        {nombreLocal(local)}
      </p>
      <button
        type="button"
        onClick={cambiarLocal}
        className="flex min-h-11 items-center px-1 text-sm whitespace-nowrap text-tinta-suave underline decoration-borde-fuerte underline-offset-4"
      >
        Cambiar<span className="sr-only"> de local</span>
      </button>
      {/* Finanzas y Ajustes son del dueño: van arriba, con ícono, y el nombre lo dice el lector de pantalla. */}
      <button type="button" onClick={() => irA("finanzas")} aria-current={izquierda === "finanzas" ? "page" : undefined} aria-label="Finanzas" title="Finanzas" className={`ml-auto ${ARRIBA}`}>
        <IconoFinanzas />
      </button>
      <button type="button" onClick={() => irA("ajustes")} aria-current={izquierda === "ajustes" ? "page" : undefined} aria-label="Ajustes" title="Ajustes" className={`-ml-1.5 ${ARRIBA}`}>
        <IconoAjustes />
      </button>
    </header>
  );
}

/** Abajo, en el celular: las secciones, con los pendientes de Notificaciones. */
export function NavegacionMovil({ vista, irA, pendientes }: { vista: Seccion; irA: (v: Seccion) => void; pendientes: number }) {
  return (
    <nav aria-label="Principal" className="grid grid-cols-5 border-t border-borde bg-lateral pb-[env(safe-area-inset-bottom)] lg:hidden">
      {EN_LA_BARRA.map((v) => (
        <button
          key={v.id}
          type="button"
          aria-current={vista === v.id ? "page" : undefined}
          onClick={() => irA(v.id)}
          className={`relative grid min-h-14 min-w-0 content-center justify-items-center gap-0.5 border-t-2 text-xs ${vista === v.id ? "border-tinta text-tinta" : "border-transparent text-tinta-suave"}`}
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
