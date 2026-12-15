import { buscarEnElNegocio } from "@/lib/consultas";
import { analizarPatente } from "@/lib/patente";
import type { Estado } from "@/lib/tipos";
import type { ErroresReserva } from "@/lib/acciones";
import { Chapa } from "./Chapa";
import { Error } from "./ErrorDeCampo";
import { Opciones } from "./Opciones";

export type ClienteDelFormulario = { modo: "existente" | "nuevo"; q: string; clienteId: string; nombre: string; telefono: string; patente: string };
type Campo = "nombre" | "telefono" | "patente";

const ROTULO = "grid gap-1.5 text-sm text-tinta-suave";

/** Lo que escribió en la búsqueda pasa al campo que corresponde si lo carga como nuevo. */
function comoNuevo(q: string): Partial<ClienteDelFormulario> {
  const t = q.trim();
  if (!analizarPatente(t).error) return { patente: t.toUpperCase() };
  if (/^[\d\s+()-]+$/.test(t)) return { telefono: t };
  return { nombre: t };
}

/**
 * El cliente de la reserva a mano (S11): uno que ya vino, de cualquiera de los
 * dos locales, buscándolo por nombre, patente o teléfono; o uno nuevo, con los
 * mismos datos y las mismas reglas que la carga del auto.
 */
export function ElegirCliente(props: { estado: Estado; datos: ClienteDelFormulario; cambiar: (c: Partial<ClienteDelFormulario>) => void; errores: ErroresReserva }) {
  const { estado, datos, cambiar, errores } = props;
  const encontrados = buscarEnElNegocio(estado, datos.q).slice(0, 4);

  const campo = (k: Campo, rotulo: string, ejemplo: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className={ROTULO}>
        {rotulo}
        <input
          id={`reserva-${k}`}
          value={datos[k]}
          onChange={(e) => cambiar({ [k]: e.target.value })}
          placeholder={ejemplo}
          autoComplete="off"
          aria-invalid={Boolean(errores[k])}
          aria-describedby={`error-reserva-${k}`}
          className={`campo text-tinta ${k === "nombre" ? "" : "font-mono tabular-nums"}`}
          {...extra}
        />
      </label>
      <Error id={`error-reserva-${k}`} texto={errores[k]} />
    </div>
  );

  return (
    <fieldset className="grid min-w-0 gap-3">
      <legend className="mb-2 text-sm font-medium">Cliente</legend>
      <Opciones
        nombre="cliente-reserva"
        rotulo="Qué cliente"
        opciones={[{ valor: "existente", texto: "Ya vino antes" }, { valor: "nuevo", texto: "Cliente nuevo" }] as const}
        valor={datos.modo}
        alCambiar={(modo) => cambiar({ modo })}
      />
      {datos.modo === "existente" ? (
        <>
          <label className={ROTULO}>
            Buscar por nombre, patente o teléfono
            <input
              id="reserva-cliente"
              type="search"
              value={datos.q}
              onChange={(e) => cambiar({ q: e.target.value, clienteId: "" })}
              placeholder="Marta, AC 762 o 351…"
              autoComplete="off"
              aria-invalid={Boolean(errores.cliente)}
              aria-describedby="error-reserva-cliente"
              className="campo text-tinta"
            />
          </label>
          {datos.q.trim() && encontrados.length === 0 ? (
            <p className="text-sm text-tinta-suave">
              No hay clientes con «{datos.q.trim()}».{" "}
              <button type="button" onClick={() => cambiar({ modo: "nuevo", ...comoNuevo(datos.q) })} className="min-h-6 text-tinta underline decoration-borde-fuerte underline-offset-3">
                Cargarlo como nuevo
              </button>
            </p>
          ) : (
            <div role="radiogroup" aria-label="Clientes encontrados" className="grid gap-1">
              {encontrados.map((c) => (
                <label
                  key={c.id}
                  className="relative flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1 ring-1 ring-borde ring-inset hover:bg-hundido has-checked:bg-hundido has-checked:ring-2 has-checked:ring-tinta has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-tinta"
                >
                  <input type="radio" name="cliente-encontrado" className="sr-only" checked={datos.clienteId === c.id} onChange={() => cambiar({ clienteId: c.id })} />
                  <span className="grid min-w-0 leading-tight font-medium">
                    <span className="truncate">{c.nombre ?? "Sin nombre"}</span>
                    <span className="font-mono text-xs font-normal text-tinta-tenue tabular-nums">{c.telefono}</span>
                  </span>
                  <Chapa patente={c.autos[0]} mini />
                </label>
              ))}
            </div>
          )}
          <Error id="error-reserva-cliente" texto={errores.cliente} />
        </>
      ) : (
        <>
          {campo("nombre", "Nombre y apellido", "Ej.: Jorge Paz", { maxLength: 60 })}
          {campo("telefono", "Teléfono (WhatsApp)", "351 555 1234", { type: "tel", inputMode: "tel", maxLength: 24 })}
          {campo("patente", "Patente", "AA 000 AA o AAA 000", { autoCapitalize: "characters", maxLength: 12, spellCheck: false })}
        </>
      )}
    </fieldset>
  );
}
