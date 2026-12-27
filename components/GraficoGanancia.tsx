import type { GananciaDelDia } from "@/lib/finanzas";
import { diaCorto, diaMes, diaSemana, pesos } from "@/lib/formato";

const ALTO = 190;
/** Arriba, el lugar de la cifra del día más alto; abajo, el de los días. */
const TECHO = 30;
const PISO = 158;

/** Qué días llevan etiqueta para que no pasen de `maximo`: parejas, y siempre la del último. */
export function etiquetas(cuantos: number, maximo: number): Set<number> {
  const paso = Math.max(1, Math.ceil((cuantos - 1) / (maximo - 1)));
  return new Set(Array.from({ length: cuantos }, (_, i) => i).filter((i) => (cuantos - 1 - i) % paso === 0));
}

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * La ganancia de cada día del período (S12): tramos rectos y puntos cuadrados. Un
 * día sin movimiento corta la línea. Los textos no se achican con la pantalla:
 * en una angosta se ven menos cifras.
 */
export function GraficoGanancia({ serie }: { serie: GananciaDelDia[] }) {
  const n = serie.length;
  const conDatos = serie.flatMap((d) => (d.ganancia === null ? [] : [d.ganancia]));
  if (n < 2 || conDatos.length === 0) return null;

  const max = Math.max(0, ...conDatos);
  const min = Math.min(0, ...conDatos);
  // Con días en rojo, su cifra va abajo del punto y necesita lugar.
  const piso = min < 0 ? PISO - 22 : PISO;
  const y = (v: number) => (max === min ? piso : TECHO + ((max - v) / (max - min)) * (piso - TECHO));
  const x = (i: number) => `${(i / (n - 1)) * 100}%`;
  const lado = n > 14 ? 5 : 8;

  const [angosta, media, ancha] = [3, 7, 10].map((m) => etiquetas(n, m));
  const seVe = (i: number) =>
    `${angosta.has(i) ? "" : "hidden"} ${media.has(i) ? "@xl:inline" : "@xl:hidden"} ${ancha.has(i) ? "@4xl:inline" : "@4xl:hidden"}`;
  const semana = n <= 7;

  return (
    <div className="@container">
      <div className="px-10">
        <svg
          role="img"
          aria-label={`Ganancia por día: ${serie.flatMap((d) => (d.ganancia === null ? [] : [`${diaCorto(d.dia)} ${pesos(d.ganancia)}`])).join(", ")}`}
          width="100%"
          height={ALTO}
          className="overflow-visible text-sm tabular-nums"
        >
          <line x1="0" x2="100%" y1={y(0)} y2={y(0)} stroke="var(--borde-fuerte)" />
          {serie.map((d, i) => {
            const antes = serie[i - 1]?.ganancia ?? null;
            return d.ganancia === null || antes === null ? null : (
              <line key={d.dia} data-tramo x1={x(i - 1)} y1={y(antes)} x2={x(i)} y2={y(d.ganancia)} stroke="var(--tinta)" strokeWidth="2" />
            );
          })}
          {serie.map(({ dia, ganancia }, i) => (
            <g key={dia}>
              {ganancia === null ? null : (
                <>
                  <rect data-punto x={x(i)} y={y(ganancia)} width={lado} height={lado} transform={`translate(${-lado / 2} ${-lado / 2})`} fill="var(--tinta)">
                    <title>{`${diaCorto(dia)}: ${pesos(ganancia)}`}</title>
                  </rect>
                  {/* El borde del color del fondo la separa de la línea que pasa por atrás. */}
                  <text
                    x={x(i)}
                    y={y(ganancia) + (ganancia < 0 ? 22 : -12)}
                    textAnchor="middle"
                    paintOrder="stroke"
                    stroke="var(--fondo)"
                    strokeWidth="4"
                    fill={ganancia < 0 ? "var(--error)" : "var(--tinta)"}
                    className={seVe(i)}
                  >
                    {pesos(ganancia)}
                  </text>
                </>
              )}
              <text x={x(i)} y={ALTO - 6} textAnchor="middle" fill="var(--tinta-suave)" className={semana ? "" : seVe(i)}>
                {semana ? mayuscula(diaSemana(dia).slice(0, 3)) : diaMes(dia)}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
