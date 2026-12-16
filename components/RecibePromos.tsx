import { recibirPromos } from "@/lib/acciones";
import type { Cliente } from "@/lib/tipos";
import type { Hacer } from "./Demo";
import { Opciones } from "./Opciones";

const OPCIONES = [
  { valor: "si", texto: "Sí" },
  { valor: "no", texto: "No" },
] as const;

/**
 * «Recibe promos» (S14): el encargado lo da de baja o lo vuelve a sumar a mano.
 * Vale para los dos locales y no se le escribe al cliente.
 */
export function RecibePromos({ cliente, hacer }: { cliente: Cliente; hacer: Hacer }) {
  const quien = cliente.nombre ?? cliente.telefono;
  const cambiar = (valor: "si" | "no") =>
    hacer((e) => recibirPromos(e, cliente.id, valor === "si"), {
      texto: valor === "si" ? `${quien} vuelve a recibir promos.` : `${quien} ya no recibe promos, en los dos locales. No se le escribió.`,
    });
  return (
    <div className="mt-5 grid max-w-2xl gap-2 sm:grid-cols-[minmax(0,1fr)_12rem] sm:items-center">
      <p>
        <span className="block font-medium">Recibe promos</span>
        <span className="text-sm text-tinta-suave">Promos y recordatorios de los dos locales. El aviso de auto listo le llega igual.</span>
      </p>
      <Opciones nombre="recibe-promos" rotulo="Recibe promos" opciones={OPCIONES} valor={cliente.sinPromos ? "no" : "si"} alCambiar={cambiar} />
    </div>
  );
}
