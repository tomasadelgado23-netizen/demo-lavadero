import { useState } from "react";
import { promoRecontacto, recordatorio } from "@/lib/mensajes";
import { DESCUENTO_RECONTACTO, SEGUIMIENTO_INICIAL } from "@/lib/negocio";
import { pedir, probar } from "@/lib/comandos";
import type { DatosSeguimiento, ErroresSeguimiento } from "@/lib/seguimiento";
import type { Estado, LocalId } from "@/lib/tipos";
import { whatsappManda } from "@/lib/whatsapp";
import { Burbuja } from "./Burbuja";
import type { Hacer } from "./tipos-app";
import { Opciones } from "./Opciones";
import { ENVIO, JUAN, PLAZOS, datosDe } from "./AjustesSeguimientoDatos";

/** Ajustes → Seguimiento del local: los plazos de cada etapa, los dos textos y si el recordatorio sale solo. */
export function AjustesSeguimiento({ estado, local, hacer, limpiarNovedad }: { estado: Estado; local: LocalId; hacer: Hacer; limpiarNovedad: () => void }) {
  const { seguimiento } = estado.locales[local];
  const [datos, setDatos] = useState(datosDe(seguimiento));
  const [errores, setErrores] = useState<ErroresSeguimiento>({});
  const cambiar = (cambio: Partial<DatosSeguimiento>) => setDatos({ ...datos, ...cambio });
  const cambio = JSON.stringify(datos) !== JSON.stringify(datosDe(seguimiento));

  const guardar = (nuevos: DatosSeguimiento, texto: string) => {
    const pedido = pedir("editarSeguimiento", { local, datos: nuevos });
    const r = probar(estado, pedido);
    if (!r.ok) {
      limpiarNovedad();
      setErrores(r.errores);
      document.getElementById(`seguimiento-${Object.keys(r.errores)[0]}`)?.focus();
      return;
    }
    setErrores({});
    setDatos(datosDe(r.estado.locales[local].seguimiento));
    hacer(pedido, { texto });
  };

  const error = (campo: keyof DatosSeguimiento) =>
    errores[campo] ? (
      <p id={`seguimiento-${campo}-error`} className="mt-1.5 font-medium text-error">
        {errores[campo]}
      </p>
    ) : null;

  const texto = (campo: "textoRecordatorio" | "textoPromo", rotulo: string, marcas: string, ejemplo: string) => (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
      <div>
        <label htmlFor={`seguimiento-${campo}`} className="mb-1.5 block">{rotulo}</label>
        <textarea
          id={`seguimiento-${campo}`}
          value={datos[campo]}
          onChange={(ev) => cambiar({ [campo]: ev.target.value })}
          rows={4}
          maxLength={500}
          aria-invalid={Boolean(errores[campo])}
          aria-describedby={`seguimiento-${campo}-marcas seguimiento-${campo}-error`}
          className="campo block h-auto py-2 leading-snug"
        />
        {error(campo)}
        <p id={`seguimiento-${campo}-marcas`} className="mt-1.5 font-mono text-sm text-tinta-suave" title="Se completan solas. La línea para darse de baja va siempre">
          {marcas}
        </p>
      </div>
      <div>
        <p className="mb-1.5">Así le llega</p>
        <div className="rounded-lg bg-chat p-3">
          <Burbuja texto={ejemplo} />
        </div>
      </div>
    </div>
  );

  return (
    <form
      aria-label="Seguimiento"
      onSubmit={(ev) => {
        ev.preventDefault();
        guardar(datos, "Seguimiento guardado.");
      }}
      noValidate
      className="grid gap-7"
    >
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:max-w-2xl">
        {PLAZOS.map(({ campo, rotulo, ayuda }) => (
          <div key={campo} title={ayuda}>
            <label htmlFor={`seguimiento-${campo}`} className="mb-1.5 block">{rotulo}</label>
            <div className="flex items-center gap-2">
              <input
                id={`seguimiento-${campo}`}
                value={datos[campo]}
                onChange={(ev) => cambiar({ [campo]: ev.target.value })}
                inputMode="numeric"
                maxLength={3}
                autoComplete="off"
                aria-invalid={Boolean(errores[campo])}
                aria-describedby={`seguimiento-${campo}-error`}
                className="campo w-24 tabular-nums"
              />
              <span className="text-tinta-suave">días</span>
            </div>
            {error(campo)}
          </div>
        ))}
      </div>
      <div className="max-w-sm">
        <p className="mb-1.5">Envío del recordatorio</p>
        <Opciones
          nombre="envio-recordatorio"
          rotulo="Envío del recordatorio"
          opciones={ENVIO}
          valor={datos.automatico ? "solo" : "apruebo"}
          alCambiar={(v) => cambiar({ automatico: v === "solo" })}
        />
        {/* Mientras no salga solo de verdad, se dice: no se promete lo que no pasa. */}
        {whatsappManda() ? null : <p className="mt-1.5 text-tinta-suave">Hasta conectar WhatsApp, espera en Avisos para mandarlo desde el teléfono.</p>}
      </div>
      {texto("textoRecordatorio", "Recordatorio", "{saludo} {dias} {patente} {negocio}", recordatorio(JUAN, datos.textoRecordatorio.trim() || " ", 20, "AB123CD", estado.negocio))}
      {texto("textoPromo", "Promo para recontactar", "{saludo} {descuento} {negocio}", promoRecontacto(JUAN, datos.textoPromo.trim() || " ", DESCUENTO_RECONTACTO, estado.negocio))}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={!cambio} className="boton boton-fuerte disabled:opacity-40">
          Guardar cambios
        </button>
        {JSON.stringify(seguimiento) !== JSON.stringify(SEGUIMIENTO_INICIAL) ? (
          <button
            type="button"
            onClick={() => guardar(datosDe(SEGUIMIENTO_INICIAL), "Seguimiento: volvió al original.")}
            className="boton text-tinta-suave hover:text-tinta"
          >
            Volver al original
          </button>
        ) : null}
      </div>
    </form>
  );
}
