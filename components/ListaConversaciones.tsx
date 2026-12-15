import type { Conversacion } from "@/lib/consultas";
import { cuandoFue } from "@/lib/formato";

/**
 * Los chats del local, el del último mensaje arriba (S9). Los que esperan
 * respuesta llevan un punto y «Espera respuesta»: el cliente escribió y nadie
 * le contestó, o el bot se lo pasó al encargado.
 */
export function ListaConversaciones(props: {
  lista: Conversacion[];
  ahora: number;
  elegido: string;
  nombre: (id: string) => string;
  elegir: (id: string) => void;
}) {
  const { lista, ahora, elegido, nombre, elegir } = props;
  const esperan = lista.filter((c) => c.espera).length;
  return (
    <div className="min-w-0">
      <p className="mb-2 text-sm text-tinta-suave">
        {esperan === 0 ? "Ninguna espera respuesta." : esperan === 1 ? "1 espera respuesta." : `${esperan} esperan respuesta.`}
      </p>
      <ul aria-label="Conversaciones" className="max-h-[60dvh] divide-y divide-borde overflow-y-auto border-y border-borde">
        {lista.map(({ cliente: c, ultimo, espera }) => (
          <li key={c.id}>
            <button
              type="button"
              aria-current={c.id === elegido ? "true" : undefined}
              onClick={() => elegir(c.id)}
              className={`block w-full px-3 py-2.5 text-left transition-colors ${c.id === elegido ? "bg-superficie" : "hover:bg-superficie/60"}`}
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className={`truncate ${espera ? "font-semibold" : "font-medium"}`}>{nombre(c.id)}</span>
                <span className={`shrink-0 font-mono text-xs tabular-nums ${espera ? "text-ambar-texto" : "text-tinta-tenue"}`}>
                  {cuandoFue(ultimo.hora, ahora)}
                </span>
              </span>
              <span className="flex items-center gap-2">
                <span className="block min-w-0 flex-1 truncate text-sm text-tinta-suave">
                  {ultimo.de === "cliente" ? "" : ultimo.de === "encargado" ? "Encargado: " : "Bot: "}
                  {ultimo.texto}
                </span>
                {espera ? (
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-ambar-suave px-2 text-xs text-ambar-texto">
                    <span aria-hidden className="size-1.5 rounded-full bg-ambar" />
                    Espera respuesta
                  </span>
                ) : null}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
