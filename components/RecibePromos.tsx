import type { Cliente } from "@/lib/tipos";
import type { Hacer } from "./tipos-app";

/**
 * «Recibe promos» (S14): el encargado lo da de baja o lo vuelve a sumar a mano.
 * Vale para los dos locales y no se le escribe al cliente.
 */
export function RecibePromos({ cliente, hacer }: { cliente: Cliente; hacer: Hacer }) {
  const quien = cliente.nombre ?? cliente.telefono;
  const cambiar = (recibe: boolean) =>
    hacer({ tipo: "recibirPromos", datos: { clienteId: cliente.id, recibe } }, {
      texto: recibe ? `${quien} vuelve a recibir promos.` : `${quien} ya no recibe promos, en los dos locales. No se le escribió.`,
    });
  return (
    <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3" title="Promos y recordatorios de los dos locales. El aviso de auto listo le llega igual">
      <input type="checkbox" checked={!cliente.sinPromos} onChange={(e) => cambiar(e.target.checked)} className="size-5.5 accent-tinta" />
      Recibe promos
    </label>
  );
}
