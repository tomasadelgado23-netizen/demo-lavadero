export type Paso = "esperando" | "lavando" | "secado" | "retirar";

const PASOS: { id: Paso; texto: string }[] = [
  { id: "esperando", texto: "Espera" },
  { id: "lavando", texto: "Lavando" },
  { id: "secado", texto: "Secado" },
  { id: "retirar", texto: "Retirar" },
];

/**
 * En el celular, un paso del tablero por vez: cada pestaña dice cuántos autos
 * hay y, si la etapa tiene cupo, de cuántos: «2/4» (S4).
 */
export function PestanasMostrador(props: { paso: Paso; elegir: (p: Paso) => void; cuentas: Record<Paso, number>; cupos?: Partial<Record<Paso, number>> }) {
  const { paso, elegir, cuentas, cupos = {} } = props;
  return (
    <div role="group" aria-label="Qué paso ver" className="flex shrink-0 rounded-[10px] bg-lateral p-1 ring-1 ring-borde ring-inset">
      {PASOS.map((p) => {
        const cupo = cupos[p.id];
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={paso === p.id}
            onClick={() => elegir(p.id)}
            className={`flex min-h-11 flex-1 items-center justify-center gap-1 rounded-md px-1 text-sm font-medium whitespace-nowrap transition-colors ${
              paso === p.id ? "bg-hundido text-tinta shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]" : "text-tinta-suave hover:text-tinta"
            }`}
          >
            {p.texto}
            <span className="font-mono tabular-nums">
              {cuentas[p.id]}
              {cupo === undefined ? null : (
                <>
                  <span aria-hidden>/{cupo}</span>
                  <span className="sr-only"> de {cupo}</span>
                </>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
