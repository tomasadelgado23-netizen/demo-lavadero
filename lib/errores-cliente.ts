/**
 * Lo que se rompe en la pantalla viaja a `/api/errores` (S1 del QA): la
 * pantalla de error y los errores sueltos de la ventana pasan por acá, sin
 * repetir y a lo sumo `MAX_POR_CARGA` por carga de página.
 */

export const MAX_POR_CARGA = 5;

export type ReporteError = {
  message: string;
  stack?: string;
  digest?: string;
  url: string;
  userAgent: string;
  appVersion?: string;
};

export type Entorno = { ruta: string; userAgent: string; appVersion?: string };

function mensajeDe(error: unknown): string {
  if (error instanceof Error) return error.message || error.name;
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error) ?? String(error);
  } catch {
    return String(error);
  }
}

export function armarReporte(error: unknown, entorno: Entorno): ReporteError {
  const reporte: ReporteError = {
    message: (mensajeDe(error) || "Error").slice(0, 500),
    url: entorno.ruta.split(/[?#]/)[0],
    userAgent: entorno.userAgent.slice(0, 300),
  };
  if (error instanceof Error && error.stack) reporte.stack = error.stack.slice(0, 2000);
  const digest = (error as { digest?: unknown } | null)?.digest;
  if (typeof digest === "string") reporte.digest = digest;
  if (entorno.appVersion) reporte.appVersion = entorno.appVersion;
  return reporte;
}

/** Devuelve `reportar`: `true` si lo mandó, `false` si ya lo había mandado o se pasó del tope. */
export function crearReportero(enviar: (r: ReporteError) => void, max = MAX_POR_CARGA) {
  const vistos = new Set<string>();
  return (reporte: ReporteError): boolean => {
    // El digest separa errores distintos del servidor que Next muestra con el mismo mensaje genérico.
    const clave = `${reporte.message}\n${reporte.stack ?? ""}\n${reporte.digest ?? ""}`;
    if (vistos.has(clave) || vistos.size >= max) return false;
    vistos.add(clave);
    try {
      enviar(reporte);
    } catch {
      // Reportar nunca puede romper la pantalla.
    }
    return true;
  };
}

const reportar = crearReportero((reporte) => {
  void fetch("/api/errores", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(reporte),
    keepalive: true,
  }).catch(() => {});
});

/** Para el navegador: arma el reporte con la página actual y lo manda (una vez por error, cinco por carga). */
export function reportarError(error: unknown) {
  reportar(
    armarReporte(error, {
      ruta: location.pathname,
      userAgent: navigator.userAgent,
      appVersion: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7),
    }),
  );
}
