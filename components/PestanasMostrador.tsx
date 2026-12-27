export type Paso = "esperando" | "lavando" | "secado" | "retirar";

const PASOS: { id: Paso; texto: string }[] = [
  { id: "esperando", texto: "En cola" },
  { id: "lavando", texto: "Lavando" },
  { id: "secado", texto: "Secado" },
  { id: "retirar", texto: "Listos" },
];

/**
 * En el celular, un paso del tablero por vez, con cuántos autos hay. En uno muy
 * angosto no entran las cuatro: se desplazan dentro de su caja, sin cortar la
 * última (prueba profunda, DEF-B1). «En cola» se oculta vacía.
 */
export function PestanasMostrador(props: { paso: Paso; elegir: (p: Paso) => void; cuentas: Record<Paso, number> }) {
  const { paso, elegir, cuentas } = props;
  return (
    <div role="group" aria-label="Etapa" className="sin-barra -mx-2 flex shrink-0 justify-between gap-0.5 overflow-x-auto p-1">
      {PASOS.filter((p) => p.id !== "esperando" || cuentas.esperando > 0).map((p) => (
        <button
          key={p.id}
          type="button"
          aria-pressed={paso === p.id}
          onClick={() => elegir(p.id)}
          className={`min-h-11 shrink-0 rounded-lg px-2 whitespace-nowrap tabular-nums transition-colors max-[380px]:px-1.5 max-[380px]:text-[0.9375rem] ${paso === p.id ? "bg-hundido text-tinta" : "text-tinta-suave"}`}
        >
          {p.texto} {cuentas[p.id]}
        </button>
      ))}
    </div>
  );
}
