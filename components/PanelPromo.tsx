import { useState } from "react";
import { mandarPromo } from "@/lib/acciones";
import { clientesDormidos, destinatariosPromo } from "@/lib/consultas";
import { promo } from "@/lib/mensajes";
import { DIAS_DORMIDO } from "@/lib/negocio";
import type { Estado } from "@/lib/tipos";
import { Burbuja } from "./Burbuja";
import type { Hacer } from "./Demo";
import { Opciones } from "./Opciones";

const DESCUENTOS = [10, 15, 20].map((d) => ({ valor: d, texto: `${d}%` }));
const clientes = (n: number) => (n === 1 ? "1 cliente" : `${n} clientes`);

export function PanelPromo({ estado, hacer }: { estado: Estado; hacer: Hacer }) {
  const [descuento, setDescuento] = useState(20);
  const dormidos = clientesDormidos(estado).length;
  const lista = destinatariosPromo(estado);

  return (
    <section aria-labelledby="promo" className="space-y-4 bajita:space-y-3">
      <h2 id="promo" className="font-cartel text-3xl leading-tight bajita:text-2xl font-bold text-balance">
        {dormidos === 1 ? "1 cliente no viene" : `${dormidos} clientes no vienen`} hace más de {DIAS_DORMIDO} días
      </h2>
      {lista.length > 0 ? (
        <>
          <div>
            <p className="mb-1 font-semibold">Descuento para que vuelvan</p>
            <Opciones nombre="descuento" rotulo="Descuento" opciones={DESCUENTOS} valor={descuento} alCambiar={setDescuento} />
          </div>
          <div className="rounded-lg bg-chat p-3">
            <Burbuja texto={promo(lista[0].cliente, descuento)} />
          </div>
          <button
            type="button"
            className="boton boton-principal w-full text-lg"
            onClick={() =>
              hacer((e) => mandarPromo(e, descuento), {
                texto: `Promo enviada a ${clientes(lista.length)}.`,
                persona: "cliente",
              })
            }
          >
            Mandar a {clientes(lista.length)}
          </button>
        </>
      ) : dormidos > 0 ? (
        <p className="font-medium text-listo">
          Promo enviada. Para no cansarlos, no se les puede mandar otra por {DIAS_DORMIDO} días.
        </p>
      ) : (
        <p className="text-tinta-suave">Todos vinieron hace poco. No hace falta mandar nada.</p>
      )}
    </section>
  );
}
