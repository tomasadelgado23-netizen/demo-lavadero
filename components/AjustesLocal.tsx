import { useState } from "react";
import { MAX_NOMBRE_LOCAL } from "@/lib/acciones";
import type { Pedido } from "@/lib/comandos";
import { minutosSecadoDe } from "@/lib/estimacion";
import { cuposDe } from "@/lib/etapas";
import { nombreLocal } from "@/lib/negocio";
import type { Errores } from "@/lib/probar-todos";
import type { Estado, LocalId } from "@/lib/tipos";
import { Campo, useCampos } from "./AjustesCampos";
import { Error } from "./ErrorDeCampo";

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
/** De lunes a domingo, como se lee una semana de trabajo. */
const EN_ORDEN = [1, 2, 3, 4, 5, 6, 0];
/** Dónde se corrige cada error. */
const CAMPO_DEL_ERROR: Record<string, string> = { local: "nombre", horario: "abre", lugares: "lugares", secado: "secado", detailing: "detailing", minutos: "minutos" };
const NO_SACA = "Bajarlo no saca a nadie";

/** Ajustes → Local (S13): el nombre, el horario y cuántos autos entran en cada etapa. Se guarda todo junto. */
export function AjustesLocal({ estado, local, aplicar }: { estado: Estado; local: LocalId; aplicar: (pedidos: Pedido[], texto: string) => Errores | null }) {
  const { horario, lugares } = estado.locales[local];
  const cupos = cuposDe(estado, local);
  const { valores, errores, setErrores, escribir, vaciar, cambio, cambios } = useCampos({
    nombre: nombreLocal(estado, local),
    abre: String(horario.abre),
    cierra: String(horario.cierra),
    lugares: String(lugares),
    secado: String(cupos.secado),
    detailing: String(cupos.detailing),
    minutos: String(minutosSecadoDe(estado, local)),
  });
  /** Solo los días tocados (`true`: cerrado): los demás, como los tenga guardados cualquier equipo. */
  const [diasTocados, setDiasTocados] = useState<Record<number, boolean>>({});
  const cerrados = DIAS.map((_, dia) => dia).filter((dia) => diasTocados[dia] ?? horario.cerrados.includes(dia));
  /** Los que cambian de verdad, como se mandan: `true` si abre. */
  const dias = Object.fromEntries(DIAS.map((_, dia) => dia).filter((dia) => cerrados.includes(dia) !== horario.cerrados.includes(dia)).map((dia) => [dia, !cerrados.includes(dia)]));
  const cambioDias = Object.keys(dias).length > 0;
  const hayCambios = cambioDias || cambio("nombre", "abre", "cierra", "lugares", "secado", "detailing", "minutos");

  const guardar = (evento: React.FormEvent) => {
    evento.preventDefault();
    if (!hayCambios) return;
    // Cada pedido lleva solo lo que cambió: dos equipos no se pisan (QA total, S21).
    const { nombre, abre, cierra, lugares: lavando, secado, detailing, minutos } = cambios();
    const pedidos: Pedido[] = [];
    if (nombre !== undefined) pedidos.push({ tipo: "nombrarLocal", datos: { local, nombre } });
    if (cambioDias || cambio("abre", "cierra", "lugares")) pedidos.push({ tipo: "editarHorario", datos: { local, datos: { abre, cierra, lugares: lavando, ...(cambioDias ? { dias } : {}) } } });
    if (cambio("secado", "detailing")) pedidos.push({ tipo: "editarCupos", datos: { local, entran: true, datos: { secado, detailing } } });
    if (minutos !== undefined) pedidos.push({ tipo: "editarMinutosSecado", datos: { local, minutos } });
    const mal = aplicar(pedidos, "Cambios del local guardados.");
    if (mal === null) {
      vaciar();
      setDiasTocados({});
      return;
    }
    setErrores(mal);
    const primero = Object.keys(CAMPO_DEL_ERROR).find((k) => mal[k]);
    if (primero) document.getElementById(`local-${CAMPO_DEL_ERROR[primero]}`)?.focus();
  };

  const numero = (campo: "abre" | "cierra" | "lugares" | "secado" | "detailing" | "minutos", rotulo: string, titulo?: string, max = 2) => (
    <Campo id={`local-${campo}`} rotulo={rotulo} valor={valores[campo]} alCambiar={escribir(campo)} error={errores[campo]} max={max} numerico titulo={titulo} />
  );

  return (
    <form onSubmit={guardar} noValidate aria-label="Local" className="grid max-w-3xl gap-7">
      <div className="sm:max-w-sm">
        <Campo
          id="local-nombre"
          rotulo="Nombre"
          valor={valores.nombre}
          alCambiar={escribir("nombre")}
          error={errores.local}
          max={MAX_NOMBRE_LOCAL}
          titulo="Se ve arriba, en la caja y en los mensajes"
        />
      </div>
      <div className="grid gap-4">
        <div className="grid grid-cols-2 gap-x-4 sm:max-w-xs">
          {numero("abre", "Abre a las")}
          {numero("cierra", "Cierra a las")}
          <div className="col-span-full empty:hidden">
            <Error id="local-horario-error" texto={errores.horario} />
          </div>
        </div>
        <fieldset aria-describedby={errores.cerrados ? "local-cerrados-error" : undefined}>
          <legend className="mb-1.5">Días que abre</legend>
          <div className="flex flex-wrap gap-2">
            {EN_ORDEN.map((dia) => {
              const abre = !cerrados.includes(dia);
              return (
                <button
                  key={dia}
                  type="button"
                  aria-pressed={abre}
                  onClick={() => setDiasTocados((x) => ({ ...x, [dia]: abre }))}
                  className={`boton min-w-24 ${abre ? "boton-secundario" : "text-tinta-tenue line-through"}`}
                >
                  {DIAS[dia]}
                </button>
              );
            })}
          </div>
          <Error id="local-cerrados-error" texto={errores.cerrados} />
        </fieldset>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {numero("lugares", "Autos lavando", `Los que se lavan a la vez. ${NO_SACA}`)}
        {numero("secado", "Autos en secado", NO_SACA)}
        {numero("detailing", "Autos en detailing", NO_SACA)}
        {numero("minutos", "Minutos de secado", "Para calcular a qué hora queda listo cada auto", 3)}
      </div>
      <button type="submit" disabled={!hayCambios} className="boton boton-fuerte justify-self-start disabled:opacity-40">
        Guardar cambios
      </button>
    </form>
  );
}
