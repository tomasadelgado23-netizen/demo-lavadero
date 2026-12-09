import { adelantarDias, cerrarDia } from "@/lib/acciones";
import { reiniciar } from "@/lib/almacen";
import { diaCorto, hora, minutosDelDia } from "@/lib/formato";
import { DIAS_RECORDATORIO, HORA_REPORTE } from "@/lib/negocio";
import type { Estado } from "@/lib/tipos";
import type { Hacer } from "./Demo";

const BOTON =
  "min-h-11 lg:min-h-9 rounded-md px-3 font-semibold whitespace-nowrap ring-1 ring-petroleo-claro ring-inset hover:bg-petroleo-claro disabled:opacity-45 disabled:hover:bg-transparent";

/** El reloj de la demo. Va aparte y oscuro: no es parte del producto. */
export function BarraDemo(props: { estado: Estado; hacer: Hacer; alReiniciar: () => void }) {
  const { estado, hacer, alReiniciar } = props;
  const cerrado = minutosDelDia(estado.ahora) >= HORA_REPORTE;

  return (
    <section
      aria-label="Controles de la demo"
      className="sobre-oscuro flex flex-wrap items-center gap-x-5 gap-y-2 bg-petroleo px-4 py-2 lg:py-1 text-sm text-sobre-petroleo lg:px-8"
    >
      <p className="mr-auto">
        Demo con datos ficticios.{" "}
        <time className="font-semibold whitespace-nowrap text-superficie tabular-nums">
          {diaCorto(estado.ahora)}, {hora(estado.ahora)}
        </time>
      </p>
      <div className="flex w-full gap-2 sm:w-auto">
        <button
          type="button"
          className={`${BOTON} flex-1`}
          onClick={() =>
            hacer((e) => adelantarDias(e, DIAS_RECORDATORIO), {
              texto: "Pasaron 15 días: salieron los recordatorios.",
              persona: "cliente",
            })
          }
        >
          Pasar {DIAS_RECORDATORIO} días
        </button>
        <button
          type="button"
          className={`${BOTON} flex-1`}
          disabled={cerrado}
          onClick={() => hacer(cerrarDia, { texto: "Son las 21: al dueño le llegó el reporte.", persona: "dueno" })}
        >
          Ir a las 21 hs
        </button>
        <button
          type="button"
          className={BOTON}
          onClick={() => {
            if (!window.confirm("¿Empezar la demo de cero? Se borra lo que cargaste.")) return;
            reiniciar();
            alReiniciar();
          }}
        >
          Reiniciar
        </button>
      </div>
    </section>
  );
}
