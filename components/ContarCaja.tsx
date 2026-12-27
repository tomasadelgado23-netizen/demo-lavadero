import { useState } from "react";
import { pedir, probar } from "@/lib/comandos";
import { cajaDelLocal } from "@/lib/consultas/movimientos";
import { hora, pesos } from "@/lib/formato";
import { nombreLocal } from "@/lib/negocio";
import { leerPesos } from "@/lib/pesos";
import type { Estado, LocalId } from "@/lib/tipos";
import type { Hacer } from "./tipos-app";
import { Error } from "./ErrorDeCampo";

const ROTULO = "mb-1 block text-sm font-medium text-tinta-suave";
const CUERPO = "sin-barra grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-5 py-4 max-lg:px-4 max-lg:pb-[max(1rem,env(safe-area-inset-bottom))]";
const diferencia = (d: number) => (d === 0 ? "Coincide" : `${d < 0 ? "Faltan" : "Sobran"} ${pesos(Math.abs(d))}`);
const Dato = ({ texto, valor }: { texto: string; valor: string }) => (
  <div className="flex justify-between gap-4">
    <dt className="text-tinta-suave">{texto}</dt>
    <dd className="tabular-nums">{valor}</dd>
  </div>
);

/**
 * Contar la caja, en la hoja al costado (S9). Guarda con `arquear`: la nota se
 * pide solo si lo contado no coincide. Si ya se contó, muestra el conteo y deja
 * volver a contar; si cambió el efectivo después, arranca contando.
 */
export function ContarCaja({ estado, local, hacer, alTerminar }: { estado: Estado; local: LocalId; hacer: Hacer; alTerminar: () => void }) {
  const { enCaja, arqueo } = cajaDelLocal(estado, local);
  const [contando, setContando] = useState(false);
  const [contado, setContado] = useState("");
  const [nota, setNota] = useState("");
  const [errores, setErrores] = useState<{ contado?: string; nota?: string }>({});
  const lectura = leerPesos(contado);
  const previa = contado.trim() && lectura.ok ? lectura.pesos - enCaja : null;

  if (arqueo && !arqueo.cambioDespues && !contando) {
    return (
      <div className={CUERPO}>
        <dl className="grid gap-2">
          <Dato texto="Hora" valor={hora(arqueo.hora)} />
          <Dato texto="Tiene que haber" valor={pesos(enCaja)} />
          <Dato texto="Efectivo contado" valor={pesos(arqueo.contado)} />
        </dl>
        <p className={`font-medium tabular-nums ${arqueo.diferencia ? "text-error" : ""}`}>{diferencia(arqueo.diferencia)}</p>
        {arqueo.nota ? <p className="wrap-break-word text-tinta-suave">«{arqueo.nota}»</p> : null}
        <button type="button" onClick={() => setContando(true)} className="boton boton-secundario justify-self-start">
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
    alTerminar();
  };

  return (
    <form onSubmit={guardar} noValidate className={CUERPO}>
      <dl>
        <Dato texto="Tiene que haber" valor={pesos(enCaja)} />
      </dl>
      <div>
        <label htmlFor="campo-contado" className={ROTULO}>Efectivo contado, sin el fondo para dar cambio</label>
        <input id="campo-contado" inputMode="numeric" value={contado} maxLength={12} autoComplete="off" autoFocus
          onChange={(e) => { setContado(e.target.value); setErrores({}); }}
          aria-invalid={Boolean(errores.contado)} aria-describedby="error-contado previa-contado" className="campo tabular-nums" />
        <Error id="error-contado" texto={errores.contado} />
        {/* Con su alto reservado: al escribir, el botón no salta. */}
        <p id="previa-contado" aria-live="polite" className={`mt-1.5 min-h-6 font-medium tabular-nums ${previa ? "text-error" : ""}`}>
          {previa === null ? "" : diferencia(previa)}
        </p>
      </div>
      {previa || errores.nota ? (
        <div>
          <label htmlFor="campo-nota" className={ROTULO}>Por qué no coincide</label>
          <input id="campo-nota" value={nota} maxLength={80} autoComplete="off"
            onChange={(e) => { setNota(e.target.value); setErrores({ ...errores, nota: undefined }); }}
            aria-invalid={Boolean(errores.nota)} aria-describedby="error-nota" className="campo" />
          <Error id="error-nota" texto={errores.nota} />
        </div>
      ) : null}
      <button type="submit" className="boton boton-fuerte w-full">Guardar conteo</button>
    </form>
  );
}
