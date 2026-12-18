/** Lo que se muestra de la conexión: nada si está todo guardado en el servidor (S4). */
export function textoDeConexion(f: { conectado: boolean; guardando: boolean; pendientes: number }): string | null {
  if (!f.conectado) return f.pendientes === 0 ? "Sin conexión" : `Sin conexión · ${f.pendientes} ${f.pendientes === 1 ? "pendiente" : "pendientes"}`;
  return f.guardando || f.pendientes > 0 ? "Guardando…" : null;
}
