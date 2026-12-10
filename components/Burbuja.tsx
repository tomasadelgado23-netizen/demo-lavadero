import Image from "next/image";
import { hora as formatearHora } from "@/lib/formato";
import { FotoAuto } from "./FotoAuto";

/** `*negrita*` como en WhatsApp. React escapa el resto. */
const conNegritas = (texto: string) =>
  texto.split(/\*([^*\n]+)\*/g).map((parte, i) => (i % 2 ? <strong key={i} className="font-medium">{parte}</strong> : parte));

export function Burbuja(props: {
  texto: string;
  hora?: number;
  propia?: boolean;
  firma?: string;
  foto?: string;
  patente?: string;
}) {
  const { texto, hora, propia = false, firma, foto, patente = "" } = props;
  return (
    <div
      className={`w-fit max-w-[88%] rounded-xl p-1.5 text-chat-tinta ${
        propia ? "ml-auto rounded-tr-sm bg-burbuja-propia" : "rounded-tl-sm bg-burbuja"
      } ${foto ? "bajita:max-w-72" : ""}`}
    >
      {foto === "ejemplo" ? <FotoAuto patente={patente} /> : null}
      {foto && foto !== "ejemplo" ? (
        <Image
          src={foto}
          alt={`Foto del auto ${patente}`}
          width={360}
          height={270}
          unoptimized
          className="max-h-72 w-full bajita:max-h-44 rounded-md object-cover"
        />
      ) : null}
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
