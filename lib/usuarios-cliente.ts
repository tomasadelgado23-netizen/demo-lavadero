import type { UsuarioDeLaLista } from "@/lib/servidor/usuarios";
import type { Rol } from "./tipos";

/**
 * Los usuarios y la clave desde el navegador (onboarding S1). No pasan por la
 * cola de comandos: sin internet no se hacen, y se dice.
 */

export type { UsuarioDeLaLista };
export const SIN_INTERNET = "Necesitás internet para esto.";

type Respuesta<T> = { ok: true; datos: T } | { ok: false; error: string };

async function pedir<T>(url: string, metodo: string, cuerpo?: unknown): Promise<Respuesta<T>> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return { ok: false, error: SIN_INTERNET };
  let r: Response;
  try {
    r = await fetch(url, {
      method: metodo,
      headers: cuerpo === undefined ? undefined : { "Content-Type": "application/json" },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      cache: "no-store",
    });
  } catch {
    return { ok: false, error: SIN_INTERNET };
  }
  const datos = r.status === 204 ? null : await r.json().catch(() => null);
  if (!r.ok) return { ok: false, error: (datos as { error?: string } | null)?.error ?? "No se pudo. Probá de nuevo." };
  return { ok: true, datos: datos as T };
}

const deUsuario = (id: string) => `/api/usuarios/${encodeURIComponent(id)}`;

export const traerUsuarios = () => pedir<{ usuarios: UsuarioDeLaLista[]; yo: string }>("/api/usuarios", "GET");
export const agregarUsuario = (datos: { nombre: string; email: string; rol: Rol }) =>
  pedir<{ usuario: UsuarioDeLaLista; clave: string }>("/api/usuarios", "POST", datos);
export const cambiarRol = (id: string, rol: Rol) => pedir<{ usuario: UsuarioDeLaLista }>(deUsuario(id), "PATCH", { rol });
export const restablecerClave = (id: string) => pedir<{ clave: string }>(`${deUsuario(id)}/clave`, "POST");
export const darDeBaja = (id: string) => pedir<null>(deUsuario(id), "DELETE");
export const cambiarMiClave = (datos: { actual: string; nueva: string; repetida: string }) => pedir<{ ok: true }>("/api/clave", "POST", datos);
