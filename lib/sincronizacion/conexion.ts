/** Lo que se muestra de la conexión: nada si está todo guardado en el servidor (S4). */
export function textoDeConexion(f: { conectado: boolean; guardando: boolean; pendientes: number }): string | null {
  if (!f.conectado) return f.pendientes === 0 ? "Sin conexión" : `Sin conexión · ${f.pendientes} ${f.pendientes === 1 ? "pendiente" : "pendientes"}`;
  return f.guardando || f.pendientes > 0 ? "Guardando…" : null;
}

/** Al salir con cambios que el servidor no tiene: se borran del equipo, así que se avisa (S3, S4). */
export function avisoAlSalir(pendientes: number): string | null {
  if (pendientes === 0) return null;
  return pendientes === 1 ? "Hay 1 cambio sin guardar. Si salís ahora se pierde." : `Hay ${pendientes} cambios sin guardar. Si salís ahora se pierden.`;
}
