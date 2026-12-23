import { useState } from "react";
import { MAX_NOMBRE_LOCAL, type DatosHorario } from "@/lib/acciones";
import type { Pedido } from "@/lib/comandos";
import { DIRECCIONES, nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { FilaAjuste } from "./FilaAjuste";

/** Prueba el pedido contra el estado de ahora; si está bien, lo manda y avisa. Si no, devuelve el error. */
type Aplicar = (pedido: Pedido, texto: string) => string | null;

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
/** De lunes a domingo, como se lee una semana de trabajo. */
const EN_ORDEN = [1, 2, 3, 4, 5, 6, 0];

/** El horario, los días que no abre y cuántos autos se lavan a la vez en ese local (S13). */
export function AjustesHorario({ estado, local, aplicar }: { estado: Estado; local: LocalId; aplicar: Aplicar }) {
  const { horario, lugares } = estado.locales[local];
  const [errorDias, setErrorDias] = useState<string | null>(null);
  const actual: DatosHorario = { abre: String(horario.abre), cierra: String(horario.cierra), cerrados: horario.cerrados, lugares: String(lugares) };
  const guardar = (cambio: Partial<DatosHorario>, texto: string) => aplicar({ tipo: "editarHorario", datos: { local, datos: { ...actual, ...cambio } } }, texto);

  const alternar = (dia: number) => {
    const cerrados = horario.cerrados.includes(dia) ? horario.cerrados.filter((d) => d !== dia) : [...horario.cerrados, dia];
    const abre = !cerrados.includes(dia);
    setErrorDias(guardar({ cerrados }, `${nombreLocal(estado, local)}: ${DIAS[dia].toLowerCase()} ${abre ? "abierto" : "cerrado"}.`));
  };

  return (
    <section aria-labelledby="ajustes-horario">
      <h2 id="ajustes-horario" className="text-xl font-medium">Horario y lugares</h2>
      <p className="mt-1 text-tinta-suave">
        No hay turnos: el cliente viene cuando quiere. El horario va en la promo «Traé tu auto».
        Con todos los lugares ocupados, el auto que llega queda esperando y entra solo cuando se libera uno.
      </p>

      <ul className="mt-5 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde">
        <FilaAjuste
          key={`nombre-${local}-${nombreLocal(estado, local)}`}
          titulo="Nombre del local"
          detalle="Se ve arriba, en la caja y en los mensajes."
          campos={[{ id: "nombre-local", rotulo: "Nombre", valor: nombreLocal(estado, local), max: MAX_NOMBRE_LOCAL, placeholder: "Sucursal Alvear" }]}
          guardar={([nombre]) =>
            aplicar({ tipo: "nombrarLocal", datos: { local, nombre } }, `Ahora ${nombreLocal(estado, local)} se llama «${nombre.trim().replace(/\s+/g, " ")}».`)
          }
        />
        <li className="grid gap-1 py-4 lg:grid-cols-[9rem_minmax(0,1fr)] lg:gap-6">
          <p className="font-medium">Dirección</p>
          <p>{DIRECCIONES[local]}</p>
        </li>
        <FilaAjuste
          key={`horario-${local}-${horario.abre}-${horario.cierra}`}
          titulo="Horario"
          detalle="Lo dice la promo «Traé tu auto»."
          campos={[
            { id: "horario-abre", rotulo: "Abre a las", valor: actual.abre, ancho: "w-28", numerico: true, max: 2 },
            { id: "horario-cierra", rotulo: "Cierra a las", valor: actual.cierra, ancho: "w-28", numerico: true, max: 2 },
          ]}
          guardar={([abre, cierra]) => guardar({ abre, cierra }, `${nombreLocal(estado, local)} atiende de ${abre.trim()} a ${cierra.trim()}.`)}
        />
        <FilaAjuste
          key={`lugares-${local}-${lugares}`}
          titulo="Lugares"
          detalle="Cuántos autos se lavan a la vez. Bajarlo no saca a nadie de Lavando."
          campos={[{ id: "horario-lugares", rotulo: "Autos a la vez", valor: actual.lugares, ancho: "w-28", numerico: true, max: 2 }]}
          guardar={([n]) => guardar({ lugares: n }, `${nombreLocal(estado, local)}: ${n.trim()} autos a la vez.`)}
        />
        <li className="grid gap-3 py-4 lg:grid-cols-[9rem_minmax(0,1fr)] lg:gap-6">
          <p>
            <span className="font-medium">Días que abre</span>
            <span className="block text-sm text-tinta-suave">Tocá un día para abrirlo o cerrarlo.</span>
          </p>
          <div>
            <div role="group" aria-label={`Días que abre ${nombreLocal(estado, local)}`} className="flex flex-wrap gap-2">
              {EN_ORDEN.map((dia) => {
                const abre = !horario.cerrados.includes(dia);
                return (
                  <button
                    key={dia}
                    type="button"
                    aria-pressed={abre}
                    onClick={() => alternar(dia)}
                    className={`boton min-w-24 ${abre ? "boton-secundario" : "text-tinta-tenue line-through"}`}
                  >
                    {DIAS[dia]}
                  </button>
                );
              })}
            </div>
            {errorDias ? <p className="mt-2 text-sm font-medium text-error">{errorDias}</p> : null}
          </div>
        </li>
      </ul>
    </section>
  );
}
