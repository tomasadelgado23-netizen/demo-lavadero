import { MAX_NEGOCIO, editarNegocio } from "@/lib/acciones";
import type { Estado } from "@/lib/tipos";
import { FilaAjuste } from "./FilaAjuste";

type Aplicar = (r: { ok: true; estado: Estado } | { ok: false; errores: Record<string, string | undefined> }, texto: string) => string | null;

/** El nombre del negocio: uno solo para los dos locales. Va arriba en la app y en los mensajes al cliente. */
export function AjustesNegocio({ estado, aplicar }: { estado: Estado; aplicar: Aplicar }) {
  return (
    <ul aria-label="Nombre del negocio" className="mb-8 border-t-2 border-b border-tinta border-b-borde">
      <FilaAjuste
        key={estado.negocio}
        titulo="Nombre del negocio"
        detalle="El de los dos locales. Se ve arriba y en los mensajes, con {negocio}."
        campos={[{ id: "nombre-negocio", rotulo: "Nombre", valor: estado.negocio, max: MAX_NEGOCIO, placeholder: "Lavadero Sierras" }]}
        guardar={([nombre]) => aplicar(editarNegocio(estado, nombre), `Ahora el negocio se llama «${nombre.trim().replace(/\s+/g, " ")}».`)}
      />
    </ul>
  );
}
