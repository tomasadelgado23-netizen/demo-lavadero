import type { MouseEvent } from "react";
import { pedir, probar } from "@/lib/comandos";
import { enlaceParaMandar } from "@/lib/consultas";
import type { Estado, Lavado } from "@/lib/tipos";
import { toques } from "@/lib/toques";
import type { Hacer } from "./tipos-app";

/**
 * La pregunta de «Listo» (reunión 16/12, S2): avisar o no al cliente. Hay
 * clientes que esperan en el local, y un aviso al equivocado no se borra.
 */
export function PanelAvisar({ lavado, estado, hacer }: { lavado: Lavado; estado: Estado; hacer: Hacer }) {
  // El aviso se manda desde el WhatsApp del teléfono (S7): la confirmación lo abre con el texto escrito.
  const avisar = (ev: MouseEvent) => {
    if (!toques.accion(ev.timeStamp)) return;
    const pedido = pedir("marcarListo", { lavadoId: lavado.id, avisar: true });
    const r = probar(estado, pedido);
    hacer(pedido, {
      texto: `${lavado.patente} listo. Mandale el aviso desde WhatsApp.`,
      enlace: r.ok ? enlaceParaMandar(r.estado, lavado.local, lavado.clienteId) : null,
    });
  };
  const sinAvisar = (ev: MouseEvent) => {
    if (toques.accion(ev.timeStamp)) hacer({ tipo: "marcarListo", datos: { lavadoId: lavado.id, avisar: false } }, { texto: `${lavado.patente} listo, sin avisar al cliente.` });
  };
  return (
    <>
      <p>
        ¿Le avisamos al cliente por WhatsApp?
        {lavado.esperaEnLocal ? <span className="block text-tinta-suave">Espera en el local.</span> : null}
      </p>
      <div className="grid gap-2">
        <button type="button" onClick={avisar} className="boton boton-principal min-h-14 text-lg">Listo y avisar</button>
        <button type="button" onClick={sinAvisar} className="boton boton-secundario min-h-14 text-lg">Listo sin avisar</button>
      </div>
    </>
  );
}
