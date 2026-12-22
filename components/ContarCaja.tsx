import { useState } from "react";
import { pedir, probar } from "@/lib/comandos";
import type { ArqueoDelDia } from "@/lib/consultas";
import { hora, pesos } from "@/lib/formato";
import { nombreLocal } from "@/lib/negocio";
import { leerPesos } from "@/lib/pesos";
import type { Estado, LocalId } from "@/lib/tipos";
import type { Hacer } from "./tipos-app";
import { Error } from "./ErrorDeCampo";

const ROTULO = "mb-1 block text-sm font-medium text-tinta-suave";
const diferencia = (d: number) => (d === 0 ? "Coincide" : `${d < 0 ? "Faltan" : "Sobran"} ${pesos(Math.abs(d))}`);

/**
 * Contar la caja, dentro de la barra de abajo (S23). Guarda con `arquear`: la
 * nota se pide solo si lo contado no coincide. Si ya se contó, muestra lo
 * contado y «Volver a contar»; si cambió el efectivo después, pide contar de nuevo.
 */
export function ContarCaja(props: { estado: Estado; local: LocalId; hacer: Hacer; enCaja: number; arqueo: ArqueoDelDia | null }) {
  const { estado, local, hacer, enCaja, arqueo } = props;
  const [contando, setContando] = useState(false);
  const [contado, setContado] = useState("");
  const [nota, setNota] = useState("");
  const [errores, setErrores] = useState<{ contado?: string; nota?: string }>({});
  const lectura = leerPesos(contado);
  const previa = contado.trim() && lectura.ok ? lectura.pesos - enCaja : null;

  if (arqueo && !arqueo.cambioDespues && !contando) {
    return (
      <div className="grid content-start gap-1 text-sm">
        <p className="font-medium text-tinta-suave">Contada a las {hora(arqueo.hora)}</p>
        <p className="flex justify-between gap-2"><span className="text-tinta-suave">Efectivo contado</span><span className="font-mono tabular-nums">{pesos(arqueo.contado)}</span></p>
        <p className={`flex justify-between gap-2 font-medium ${arqueo.diferencia === 0 ? "text-listo" : "text-error"}`}>
          <span>{arqueo.diferencia === 0 ? "Coincide con lo que tiene que haber" : arqueo.diferencia < 0 ? "Faltan" : "Sobran"}</span>
          {arqueo.diferencia ? <span className="font-mono tabular-nums">{pesos(Math.abs(arqueo.diferencia))}</span> : null}
        </p>
        {arqueo.nota ? <p className="break-words text-tinta-suave">«{arqueo.nota}»</p> : null}
        <button type="button" onClick={() => setContando(true)} className="boton boton-secundario mt-1 min-h-10 justify-self-start px-3.5 text-sm">
          Volver a contar
        </button>
      </div>
    );
  }

  const guardar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const pedido = pedir("arquear", { local, contado, nota });
    const r = probar(estado, pedido);
    if (!r.ok) {
      setErrores(r.errores);
      document.getElementById(r.errores.contado ? "campo-contado" : "campo-nota")?.focus();
      return;
    }
    hacer(pedido, { texto: `Caja de ${nombreLocal(estado, local)} contada: ${pesos(r.estado.arqueos.at(-1)?.contado ?? 0)}.` });
    setContando(false);
    setContado("");
    setNota("");
    setErrores({});
  };

  return (
    <form onSubmit={guardar} noValidate aria-labelledby="titulo-contar" className="grid content-start gap-2">
      <p id="titulo-contar" className="text-sm font-medium">
        {arqueo?.cambioDespues ? "Se cobró o se gastó en efectivo después de contar. Volvé a contar." : arqueo ? "Volver a contar" : "Contá los billetes de la caja"}
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
        <div>
          <label htmlFor="campo-contado" className={ROTULO}>Efectivo contado</label>
          <input id="campo-contado" inputMode="numeric" value={contado} placeholder="$ 0" maxLength={12} autoComplete="off" autoFocus
            onChange={(e) => { setContado(e.target.value); setErrores({}); }}
            aria-invalid={Boolean(errores.contado)} aria-describedby="error-contado previa-contado" className="campo font-mono tabular-nums" />
        </div>
        <button type="submit" className="boton boton-secundario max-lg:min-h-13 lg:min-h-11">Guardar</button>
      </div>
      <Error id="error-contado" texto={errores.contado} />
      <p id="previa-contado" aria-live="polite" className={`font-mono text-sm font-medium tabular-nums empty:hidden ${previa === 0 ? "text-listo" : "text-error"}`}>
        {previa === null ? "" : diferencia(previa)}
      </p>
      {previa || errores.nota ? (
        <div>
          <label htmlFor="campo-nota" className={ROTULO}>Nota <span className="font-normal text-tinta-tenue">· no coincide: anotá por qué</span></label>
          <input id="campo-nota" value={nota} placeholder="Ej.: faltó cambio" maxLength={80} autoComplete="off"
            onChange={(e) => { setNota(e.target.value); setErrores({ ...errores, nota: undefined }); }}
            aria-invalid={Boolean(errores.nota)} aria-describedby="error-nota" className="campo" />
          <Error id="error-nota" texto={errores.nota} />
        </div>
      ) : null}
      {arqueo && !arqueo.cambioDespues ? (
        <button type="button" onClick={() => { setContando(false); setErrores({}); }} className="min-h-11 justify-self-start rounded-lg px-2 text-sm font-medium text-tinta-suave underline underline-offset-3 lg:min-h-9">
          Cancelar
        </button>
      ) : null}
    </form>
  );
}
