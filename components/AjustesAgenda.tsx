import { useState } from "react";
import { editarAgenda, type DatosAgenda } from "@/lib/acciones";
import { DIRECCIONES, nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { FilaAjuste } from "./FilaAjuste";

type Aplicar = (r: { ok: true; estado: Estado } | { ok: false; errores: Record<string, string | undefined> }, texto: string) => string | null;

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
/** De lunes a domingo, como se lee una semana de trabajo. */
const EN_ORDEN = [1, 2, 3, 4, 5, 6, 0];

/** El horario, los días que no abre y cuántos autos se lavan por turno de 1 hora en ese local (S2). */
export function AjustesAgenda({ estado, local, aplicar }: { estado: Estado; local: LocalId; aplicar: Aplicar }) {
  const { agenda } = estado.locales[local];
  const [errorDias, setErrorDias] = useState<string | null>(null);
  const actual: DatosAgenda = { abre: String(agenda.abre), cierra: String(agenda.cierra), cupo: String(agenda.cupo), cerrados: agenda.cerrados };
  const guardar = (cambio: Partial<DatosAgenda>, texto: string) => aplicar(editarAgenda(estado, local, { ...actual, ...cambio }), texto);

  const alternar = (dia: number) => {
    const cerrados = agenda.cerrados.includes(dia) ? agenda.cerrados.filter((d) => d !== dia) : [...agenda.cerrados, dia];
    const abre = !cerrados.includes(dia);
    setErrorDias(guardar({ cerrados }, `${nombreLocal(local)}: ${DIAS[dia].toLowerCase()} ${abre ? "abierto" : "cerrado"}.`));
  };

  return (
    <section aria-labelledby="ajustes-agenda">
      <h2 id="ajustes-agenda" className="text-xl font-medium">Agenda</h2>
      <p className="mt-1 text-tinta-suave">
        Los turnos son de 1 hora. Ocupan lugar las reservas del WhatsApp y los autos que llegan sin reserva. Si un turno se llena, el bot
        ofrece el otro local o el próximo turno libre. Si le preguntan el horario o dónde quedan, contesta con estos datos.
      </p>

      <ul className="mt-5 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde">
        <li className="grid gap-1 py-4 lg:grid-cols-[9rem_minmax(0,1fr)] lg:gap-6">
          <p className="font-medium">Dirección</p>
          <p>{DIRECCIONES[local]}</p>
        </li>
        <FilaAjuste
          key={`horario-${local}-${agenda.abre}-${agenda.cierra}`}
          titulo="Horario"
          detalle="El último turno empieza una hora antes de cerrar."
          campos={[
            { id: "agenda-abre", rotulo: "Abre a las", valor: actual.abre, ancho: "w-28", numerico: true, max: 2 },
            { id: "agenda-cierra", rotulo: "Cierra a las", valor: actual.cierra, ancho: "w-28", numerico: true, max: 2 },
          ]}
          guardar={([abre, cierra]) => guardar({ abre, cierra }, `${nombreLocal(local)} atiende de ${abre.trim()} a ${cierra.trim()}.`)}
        />
        <FilaAjuste
          key={`cupo-${local}-${agenda.cupo}`}
          titulo="Autos por turno"
          detalle="Cuántos puede lavar el equipo en una hora. Bajarlo no cancela reservas."
          campos={[{ id: "agenda-cupo", rotulo: "Autos", valor: actual.cupo, ancho: "w-28", numerico: true, max: 2 }]}
          guardar={([cupo]) => guardar({ cupo }, `${nombreLocal(local)}: ${cupo.trim()} autos por turno.`)}
        />
        <li className="grid gap-3 py-4 lg:grid-cols-[9rem_minmax(0,1fr)] lg:gap-6">
          <p>
            <span className="font-medium">Días que abre</span>
            <span className="block text-sm text-tinta-suave">Tocá un día para abrirlo o cerrarlo.</span>
          </p>
          <div>
            <div role="group" aria-label={`Días que abre ${nombreLocal(local)}`} className="flex flex-wrap gap-2">
              {EN_ORDEN.map((dia) => {
                const abre = !agenda.cerrados.includes(dia);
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
