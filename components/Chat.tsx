import { diaCorto, inicioDelDia } from "@/lib/formato";
import type { Mensaje } from "@/lib/tipos";
import { Burbuja } from "./Burbuja";

/** El bot "tarda" un instante en contestar, para que se lea como una charla. */
const ESPERA_RESPUESTA = "650ms";

export function Chat({ mensajes, patente, vacio }: { mensajes: Mensaje[]; patente: string; vacio: string }) {
  const ultimoId = mensajes.at(-1)?.id;

  // `flex-col-reverse` ancla el scroll abajo sin JavaScript. Con un efecto fallaba
  // en el celular: corría con el chat oculto, donde no hay altura que medir.
  return (
    <div
      role="log"
      aria-label="Conversación"
      tabIndex={0}
      className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-3 py-3"
    >
      {mensajes.length === 0 ? (
        <p className="mx-auto mt-8 mb-auto max-w-64 text-center text-balance text-tinta-suave">{vacio}</p>
      ) : (
        <ol className="mb-auto space-y-2">
          {mensajes.map((m, i) => {
            const previo = mensajes[i - 1];
            const diaNuevo = !previo || inicioDelDia(previo.hora) !== inicioDelDia(m.hora);
            const propia = m.de === "cliente" || m.de === "dueno";
            const contesta = !propia && (previo?.de === "cliente" || previo?.de === "dueno");
            return (
              <li key={m.id}>
                {diaNuevo ? (
                  <p className="mx-auto mb-2 w-fit rounded-md bg-superficie px-3 py-1 text-sm text-tinta-suave">
                    {diaCorto(m.hora)}
                  </p>
                ) : null}
                <div
                  className={m.id === ultimoId ? "llega" : ""}
                  style={contesta ? ({ "--espera": ESPERA_RESPUESTA } as React.CSSProperties) : undefined}
                >
                  <Burbuja
                    texto={m.texto}
                    hora={m.hora}
                    foto={m.foto}
                    patente={patente}
                    propia={propia}
                    firma={m.de === "encargado" ? "Encargado" : undefined}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
