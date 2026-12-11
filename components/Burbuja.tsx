import { hora as formatearHora } from "@/lib/formato";

/** `*negrita*` como en WhatsApp. React escapa el resto. */
const conNegritas = (texto: string) =>
  texto.split(/\*([^*\n]+)\*/g).map((parte, i) => (i % 2 ? <strong key={i} className="font-medium">{parte}</strong> : parte));

export function Burbuja(props: {
  texto: string;
  hora?: number;
  propia?: boolean;
  firma?: string;
}) {
  const { texto, hora, propia = false, firma } = props;
  return (
    <div
      className={`w-fit max-w-[88%] rounded-xl p-1.5 text-chat-tinta ${
        propia ? "ml-auto rounded-tr-sm bg-burbuja-propia" : "rounded-tl-sm bg-burbuja"
      }`}
    >
      <div className="px-1.5 pt-1 pb-0.5 leading-snug">
        {firma ? <p className="text-sm font-medium text-tinta-suave">{firma}</p> : null}
        <p className="wrap-anywhere whitespace-pre-line">{conNegritas(texto)}</p>
        {hora === undefined ? null : (
          <p className="mt-0.5 text-right font-mono text-[0.6875rem] text-tinta-tenue tabular-nums">{formatearHora(hora)}</p>
        )}
      </div>
    </div>
  );
}
