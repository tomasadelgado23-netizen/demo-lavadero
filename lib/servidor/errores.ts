import { SIN_PERFIL, type Contexto, type SinPerfil } from "./acceso";

/**
 * `POST /api/errores`: lo que se rompió en la pantalla de un equipo (S1 del QA),
 * para verlo en los logs de Vercel buscando `ETIQUETA`. Nunca devuelve lo que
 * llegó y registra solo el usuario (id), su rol y el error.
 */

export const ETIQUETA = "[error-cliente]";
/** 8 KB: un reporte normal pesa menos de 3. */
export const MAX_CUERPO = 8 * 1024;

const TOPES = { message: 500, stack: 2000, digest: 200, url: 300, userAgent: 300, appVersion: 100 } as const;
type Campo = keyof typeof TOPES;
const OPCIONALES: Campo[] = ["stack", "digest", "appVersion"];

const error = (status: number, mensaje: string) => Response.json({ error: mensaje }, { status });
const MUY_GRANDE = () => error(413, "El reporte es demasiado grande.");

/** El reporte limpio, o `null` si no tiene la forma esperada. */
function leerReporte(crudo: unknown): Partial<Record<Campo, string>> | null {
  if (typeof crudo !== "object" || crudo === null || Array.isArray(crudo)) return null;
  const o = crudo as Record<string, unknown>;
  const reporte: Partial<Record<Campo, string>> = {};
  for (const campo of Object.keys(TOPES) as Campo[]) {
    const valor = o[campo];
    if (valor === undefined && OPCIONALES.includes(campo)) continue;
    if (typeof valor !== "string") return null;
    reporte[campo] = valor.slice(0, TOPES[campo]);
  }
  if (!reporte.message || !reporte.url?.startsWith("/")) return null;
  reporte.url = reporte.url.split(/[?#]/)[0];
  return reporte;
}

export async function atenderErrorCliente(
  ctx: Contexto | SinPerfil | null,
  request: Request,
  registrar: (etiqueta: string, linea: string) => void = console.error,
): Promise<Response> {
  if (!ctx) return error(401, "Hay que entrar.");
  if (ctx === SIN_PERFIL) return error(403, "Tu usuario no tiene un local asignado.");
  if (Number(request.headers.get("content-length")) > MAX_CUERPO) return MUY_GRANDE();

  const texto = await request.text().catch(() => null);
  if (texto === null) return error(400, "No se pudo leer el reporte.");
  if (new TextEncoder().encode(texto).length > MAX_CUERPO) return MUY_GRANDE();

  let crudo: unknown;
  try {
    crudo = JSON.parse(texto);
  } catch {
    crudo = null;
  }
  const reporte = leerReporte(crudo);
  if (!reporte) return error(400, "El reporte no tiene la forma esperada.");

  // Una sola línea (JSON escapa los saltos del stack): se busca entera en los logs.
  registrar(ETIQUETA, JSON.stringify({ usuario: ctx.usuarioId, rol: ctx.rol, ...reporte }));
  return new Response(null, { status: 204 });
}
