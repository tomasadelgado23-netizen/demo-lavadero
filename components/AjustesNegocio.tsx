import { MAX_NEGOCIO } from "@/lib/acciones";
import type { Pedido } from "@/lib/comandos";
import type { Estado } from "@/lib/tipos";
import { FilaAjuste } from "./FilaAjuste";

/** Prueba el pedido contra el estado de ahora; si está bien, lo manda y avisa. Si no, devuelve el error. */
type Aplicar = (pedido: Pedido, texto: string) => string | null;

/** El nombre del negocio: uno solo para los dos locales. Va arriba en la app y en los mensajes al cliente. */
export function AjustesNegocio({ estado, aplicar }: { estado: Estado; aplicar: Aplicar }) {
  return (
    <ul aria-label="Nombre del negocio" className="mb-8 border-t-2 border-b border-tinta border-b-borde">
      <FilaAjuste
        key={estado.negocio}
        titulo="Nombre del negocio"
        detalle="El de los dos locales. Se ve arriba y en los mensajes, con {negocio}."
        campos={[{ id: "nombre-negocio", rotulo: "Nombre", valor: estado.negocio, max: MAX_NEGOCIO, placeholder: "Lavadero Sierras" }]}
        guardar={([nombre]) => aplicar({ tipo: "editarNegocio", datos: { texto: nombre } }, `Ahora el negocio se llama «${nombre.trim().replace(/\s+/g, " ")}».`)}
      />
    </ul>
  );
}
