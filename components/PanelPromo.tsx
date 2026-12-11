import { useState } from "react";
import { mandarPromo } from "@/lib/acciones";
import { clientesDormidos, destinatariosPromo } from "@/lib/consultas";
import { promo } from "@/lib/mensajes";
import { DIAS_DORMIDO } from "@/lib/negocio";
import type { Estado } from "@/lib/tipos";
import { Burbuja } from "./Burbuja";
import type { Hacer } from "./Demo";
import { Opciones } from "./Opciones";
import { Renglon } from "./Renglon";

const DESCUENTOS = [10, 15, 20].map((d) => ({ valor: d, texto: `${d}%` }));
const clientes = (n: number) => (n === 1 ? "1 cliente" : `${n} clientes`);

export function PanelPromo({ estado, hacer }: { estado: Estado; hacer: Hacer }) {
  const [descuento, setDescuento] = useState(20);
  const dormidos = clientesDormidos(estado).length;
  const lista = destinatariosPromo(estado);
  const conBaja = clientesDormidos(estado).filter((d) => d.cliente.sinPromos).length;
  const recientes = dormidos - conBaja - lista.length;
  const afuera = [
    conBaja === 1 ? "1 pidió la baja" : conBaja > 1 ? `${conBaja} pidieron la baja` : null,
    recientes === 1 ? "1 ya recibió una hace poco" : recientes > 1 ? `${recientes} ya recibieron una hace poco` : null,
  ].filter(Boolean);

  return (
    <section aria-labelledby="promo">
      <h2 id="promo" className="text-xl font-medium">Promo para que vuelvan</h2>
      <p className="mt-1 mb-5 text-tinta-suave bajita:mb-3">
        {dormidos === 1 ? "1 cliente no viene" : `${dormidos} clientes no vienen`} hace más de {DIAS_DORMIDO} días. Les llega por WhatsApp.
        {lista.length > 0 && afuera.length > 0 ? ` Va a ${clientes(lista.length)}: ${afuera.join(" y ")}.` : null}
      </p>
      {lista.length > 0 ? (
        <div className="border-t-2 border-tinta">
          <Renglon rotulo="Descuento">
            <div className="md:max-w-xs">
              <Opciones nombre="descuento" rotulo="Descuento" opciones={DESCUENTOS} valor={descuento} alCambiar={setDescuento} />
            </div>
          </Renglon>
          <Renglon rotulo="Mensaje" detalle="Así le llega">
            <div className="rounded-lg bg-chat p-3 md:max-w-md">
              <Burbuja texto={promo(lista[0].cliente, descuento)} />
            </div>
          </Renglon>
          <div className="pt-5 lg:pl-[calc(9rem+1.5rem)] bajita:pt-4">
            <button
              type="button"
              className="boton boton-principal w-full text-lg sm:w-auto sm:px-10"
              onClick={() =>
                hacer((e) => mandarPromo(e, descuento), {
                  texto: `Promo enviada a ${clientes(lista.length)}.`,
                  persona: "cliente",
                })
              }
            >
              Mandar a {clientes(lista.length)}
            </button>
          </div>
        </div>
      ) : dormidos > 0 ? (
        <p className="border-t-2 border-tinta pt-4 font-medium text-listo">
          Promo enviada. Para no cansarlos, no se les puede mandar otra por {DIAS_DORMIDO} días.
        </p>
      ) : (
        <p className="border-t-2 border-tinta pt-4 text-tinta-suave">Todos vinieron hace poco. No hace falta mandar nada.</p>
      )}
    </section>
  );
}
