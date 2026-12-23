import type { Pedido } from "@/lib/comandos";
import { minutosSecadoDe } from "@/lib/estimacion";
import { cuposDe } from "@/lib/etapas";
import { nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { FilaAjuste } from "./FilaAjuste";

/** Prueba el pedido contra el estado de ahora; si está bien, lo manda y avisa. Si no, devuelve el error. */
type Aplicar = (pedido: Pedido, texto: string) => string | null;

/**
 * Cuántos autos entran en cada etapa de ese local (reunión 16/12, S4). Lavando
 * son los lugares del local (los mismos de «Horario y lugares»); con secado
 * lleno, el auto sigue en Lavando. Bajar un cupo no saca a nadie. «Minutos de
 * secado»: con lo que tarda cada servicio, da a qué hora queda listo cada auto.
 */
export function AjustesCupos({ estado, local, aplicar }: { estado: Estado; local: LocalId; aplicar: Aplicar }) {
  const cupos = cuposDe(estado, local);
  const minutosSecado = minutosSecadoDe(estado, local);
  const { horario } = estado.locales[local];
  const lavando = (n: string) =>
    aplicar(
      { tipo: "editarHorario", datos: { local, datos: { abre: String(horario.abre), cierra: String(horario.cierra), cerrados: horario.cerrados, lugares: n } } },
      `${nombreLocal(estado, local)}: ${n.trim()} autos lavándose a la vez.`,
    );
  const otro = (cambio: { secado?: string; detailing?: string }, texto: string) =>
    aplicar({ tipo: "editarCupos", datos: { local, datos: { secado: String(cupos.secado), detailing: String(cupos.detailing), ...cambio } } }, texto);

  return (
    <section aria-labelledby="ajustes-cupos">
      <h2 id="ajustes-cupos" className="text-xl font-medium">Cupos por etapa</h2>
      <p className="mt-1 text-tinta-suave">
        Cuántos autos entran a la vez en cada etapa de {nombreLocal(estado, local)}. Con Lavando lleno, el que llega espera; con
        Secado lleno, el auto sigue ocupando su lugar en Lavando.
      </p>
      <ul className="mt-5 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde">
        <FilaAjuste
          key={`cupo-lavando-${local}-${cupos.lavando}`}
          titulo="Lavando"
          detalle="Los lugares del local. Bajarlo no saca a nadie."
          campos={[{ id: "cupo-lavando", rotulo: "Autos a la vez", valor: String(cupos.lavando), ancho: "w-28", numerico: true, max: 2 }]}
          guardar={([n]) => lavando(n)}
        />
        <FilaAjuste
          key={`cupo-secado-${local}-${cupos.secado}`}
          titulo="Secado"
          detalle="Pasar a secado libera el lugar de lavado."
          campos={[{ id: "cupo-secado", rotulo: "Autos a la vez", valor: String(cupos.secado), ancho: "w-28", numerico: true, max: 2 }]}
          guardar={([n]) => otro({ secado: n }, `${nombreLocal(estado, local)}: ${n.trim()} autos en secado.`)}
        />
        <FilaAjuste
          key={`minutos-secado-${local}-${minutosSecado}`}
          titulo="Minutos de secado"
          detalle="Para calcular a qué hora queda listo cada auto."
          campos={[{ id: "minutos-secado", rotulo: "Minutos", valor: String(minutosSecado), ancho: "w-28", numerico: true, max: 3 }]}
          guardar={([n]) =>
            aplicar({ tipo: "editarMinutosSecado", datos: { local, minutos: n } }, `${nombreLocal(estado, local)}: el secado tarda ${n.trim()} minutos.`)
          }
        />
        <FilaAjuste
          key={`cupo-detailing-${local}-${cupos.detailing}`}
          titulo="Detailing"
          detalle="Pueden quedarse de 1 a 3 días."
          campos={[{ id: "cupo-detailing", rotulo: "Autos a la vez", valor: String(cupos.detailing), ancho: "w-28", numerico: true, max: 2 }]}
          guardar={([n]) => otro({ detailing: n }, `${nombreLocal(estado, local)}: ${n.trim()} autos en detailing.`)}
        />
      </ul>
    </section>
  );
}
