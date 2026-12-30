/** Con qué versión contesta el servidor: la app la compara con la suya para actualizarse sola. */
export const CABECERA_VERSION = "x-version-app";

/** Le suma a la respuesta la versión que está corriendo. Fuera de Vercel no hay, y no se manda nada. */
export function conVersion(respuesta: Response): Response {
  const version = process.env.VERCEL_GIT_COMMIT_SHA;
  if (version) respuesta.headers.set(CABECERA_VERSION, version);
  return respuesta;
}
