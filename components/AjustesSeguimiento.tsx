import { useState } from "react";
import { promoRecontacto, recordatorio } from "@/lib/mensajes";
import { DESCUENTO_RECONTACTO, SEGUIMIENTO_INICIAL } from "@/lib/negocio";
import { editarSeguimiento, type DatosSeguimiento, type ErroresSeguimiento } from "@/lib/seguimiento";
import type { AjustesSeguimiento as Ajustes, Cliente, Estado, LocalId } from "@/lib/tipos";
import { Burbuja } from "./Burbuja";
import type { Hacer } from "./Demo";
import { Opciones } from "./Opciones";

const JUAN: Cliente = {
  id: "ejemplo", autos: ["AB123CD"], telefono: "", nombre: "Juan", habitual: false, sinPromos: false, descuento: null, promoEn: null, nota: null,
};

const PLAZOS: { campo: keyof DatosSeguimiento & `dias${string}`; rotulo: string; ayuda: string }[] = [
  { campo: "diasPrimeraVez", rotulo: "Vino una sola vez", ayuda: "Su ritmo, hasta que vuelva y se pueda calcular." },
  { campo: "diasRecontactar", rotulo: "Para recontactar", ayuda: "Días después de pasarse de su ritmo: te avisa en Notificaciones." },
  { campo: "diasPerdido", rotulo: "Perdido", ayuda: "Días sin venir: sale de los avisos." },
  { campo: "diasEntreMensajes", rotulo: "Entre mensajes", ayuda: "Lo automático espera si le llegó otro mensaje hace menos." },
];

const ENVIO = [
  { valor: "solo", texto: "Sale solo" },
  { valor: "apruebo", texto: "Lo apruebo yo" },
] as const;

const datosDe = (s: Ajustes): DatosSeguimiento => {
  return {
    diasPrimeraVez: String(s.diasPrimeraVez),
    diasRecontactar: String(s.diasRecontactar),
    diasPerdido: String(s.diasPerdido),
    diasEntreMensajes: String(s.diasEntreMensajes),
    automatico: s.automatico,
    textoRecordatorio: s.textoRecordatorio,
    textoPromo: s.textoPromo,
  };
};

/** Ajustes → Seguimiento del local: los plazos de cada etapa, los dos textos y si el recordatorio sale solo. */
export function AjustesSeguimiento({ estado, local, hacer }: { estado: Estado; local: LocalId; hacer: Hacer }) {
  const { seguimiento } = estado.locales[local];
  const [datos, setDatos] = useState(datosDe(seguimiento));
  const [errores, setErrores] = useState<ErroresSeguimiento>({});
  const cambiar = (cambio: Partial<DatosSeguimiento>) => setDatos({ ...datos, ...cambio });
  const cambio = JSON.stringify(datos) !== JSON.stringify(datosDe(seguimiento));

  const guardar = (nuevos: DatosSeguimiento, texto: string) => {
    const r = editarSeguimiento(estado, local, nuevos);
    if (!r.ok) {
      setErrores(r.errores);
      document.getElementById(`seguimiento-${Object.keys(r.errores)[0]}`)?.focus();
      return;
    }
    setErrores({});
    setDatos(datosDe(r.estado.locales[local].seguimiento));
    hacer(() => r.estado, { texto });
  };

  const error = (campo: keyof DatosSeguimiento) =>
    errores[campo] ? (
      <p id={`seguimiento-${campo}-error`} className="mt-1 text-sm font-medium text-error">
        {errores[campo]}
      </p>
    ) : null;

  const texto = (campo: "textoRecordatorio" | "textoPromo", rotulo: string, marcas: string, ejemplo: string) => (
    <div className="grid gap-4 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
      <div>
        <label htmlFor={`seguimiento-${campo}`} className="mb-1 block font-medium">{rotulo}</label>
        <textarea
          id={`seguimiento-${campo}`}
          value={datos[campo]}
          onChange={(ev) => cambiar({ [campo]: ev.target.value })}
          rows={4}
          maxLength={500}
          aria-invalid={Boolean(errores[campo])}
          aria-describedby={`seguimiento-${campo}-ayuda seguimiento-${campo}-error`}
          className="campo h-auto py-2 leading-snug"
        />
        <p id={`seguimiento-${campo}-ayuda`} className="mt-1 text-sm text-tinta-suave">
          Se completan solas: <span className="font-mono">{marcas}</span>. La línea para darse de baja va siempre.
        </p>
        {error(campo)}
      </div>
      <div>
        <p className="mb-1 text-sm text-tinta-suave">Así le llega</p>
        <div className="rounded-lg bg-chat p-3">
          <Burbuja texto={ejemplo} />
        </div>
      </div>
    </div>
  );

  return (
    <section aria-labelledby="ajustes-seguimiento">
      <h2 id="ajustes-seguimiento" className="text-xl font-medium">Seguimiento</h2>
      <p className="mt-1 text-tinta-suave">
        Cada cliente tiene su ritmo: cada cuántos días viene. Al pasarse le llega un recordatorio; si sigue sin venir, te avisa a vos.
      </p>
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          guardar(datos, "Seguimiento guardado.");
        }}
        noValidate
        className="mt-5 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde"
      >
        <div className="grid gap-x-6 gap-y-4 py-4 sm:grid-cols-2">
          {PLAZOS.map(({ campo, rotulo, ayuda }) => (
            <div key={campo}>
              <label htmlFor={`seguimiento-${campo}`} className="block font-medium">{rotulo}</label>
              <p id={`seguimiento-${campo}-ayuda`} className="mb-1 text-sm text-tinta-suave">{ayuda}</p>
              <div className="flex items-center gap-2">
                <input
                  id={`seguimiento-${campo}`}
                  value={datos[campo]}
                  onChange={(ev) => cambiar({ [campo]: ev.target.value })}
                  inputMode="numeric"
                  maxLength={3}
                  autoComplete="off"
                  aria-invalid={Boolean(errores[campo])}
                  aria-describedby={`seguimiento-${campo}-ayuda seguimiento-${campo}-error`}
                  className="campo w-24 font-mono tabular-nums"
                />
                <span className="text-tinta-suave">días</span>
              </div>
              {error(campo)}
            </div>
          ))}
        </div>
        <div className="grid gap-2 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:items-center">
          <p>
            <span className="block font-medium">Recordatorio al cliente</span>
            <span className="text-sm text-tinta-suave">Si lo aprobás vos, te aparece en Notificaciones antes de salir.</span>
          </p>
          <Opciones
            nombre="envio-recordatorio"
            rotulo="Recordatorio al cliente"
            opciones={ENVIO}
            valor={datos.automatico ? "solo" : "apruebo"}
            alCambiar={(v) => cambiar({ automatico: v === "solo" })}
          />
        </div>
        {texto("textoRecordatorio", "Recordatorio", "{saludo} {dias} {patente}", recordatorio(JUAN, datos.textoRecordatorio.trim() || " ", 20, "AB123CD"))}
        {texto("textoPromo", "Promo para recontactar", "{saludo} {descuento}", promoRecontacto(JUAN, datos.textoPromo.trim() || " ", DESCUENTO_RECONTACTO))}
        <div className="flex flex-wrap gap-2 py-4">
          <button type="submit" disabled={!cambio} className="boton boton-principal disabled:opacity-40">
            Guardar
          </button>
          {JSON.stringify(seguimiento) !== JSON.stringify(SEGUIMIENTO_INICIAL) ? (
            <button
              type="button"
              onClick={() => guardar(datosDe(SEGUIMIENTO_INICIAL), "Seguimiento: volvió a lo de arranque.")}
              className="boton text-tinta-suave hover:text-tinta"
            >
              Volver a lo de arranque
            </button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
