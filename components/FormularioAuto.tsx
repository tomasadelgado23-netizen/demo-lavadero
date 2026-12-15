import { useState } from "react";
import { cargarAuto, type ErroresAuto } from "@/lib/acciones";
import { clientesConTelefono, descuentoDeLaCarga, ultimoLavado } from "@/lib/consultas";
import { haceCuanto } from "@/lib/formato";
import { nombreLocal } from "@/lib/negocio";
import { analizarPatente, normalizarPatente } from "@/lib/patente";
import type { Estado, ExtraId, LocalId, ServicioId } from "@/lib/tipos";
import type { Hacer } from "./Demo";
import { ElegirAdicionales, ElegirServicio, TotalTrabajo } from "./ElegirTrabajo";
import { Renglon } from "./Renglon";

const Error = ({ id, texto }: { id: string; texto?: string }) =>
  texto ? <p id={id} className="mt-1.5 font-medium text-error">{texto}</p> : null;

/** `alCargar` corre después de cargar: el auto aparece en «Lavando», al lado. */
export function FormularioAuto(props: { estado: Estado; hacer: Hacer; local: LocalId; alCargar: () => void }) {
  const { estado, hacer, local, alCargar } = props;
  const [patente, setPatente] = useState("");
  const [telefono, setTelefono] = useState("");
  const [servicio, setServicio] = useState<ServicioId | null>(null);
  const [extras, setExtras] = useState<ExtraId[]>([]);
  const [nota, setNota] = useState("");
  const [nombre, setNombre] = useState("");
  // Plegado para que la carga entre sin bajar; se abre solo si ya trae algo.
  const [masAbierto, setMasAbierto] = useState(false);
  const [errores, setErrores] = useState<ErroresAuto>({});

  // Los precios y las promos son los del local donde se carga.
  const { catalogo } = estado.locales[local];
  const conocido = estado.clientes.find((c) => c.autos.includes(normalizarPatente(patente)));
  const ultimo = conocido && ultimoLavado(estado, conocido.id);
  const analizada = analizarPatente(patente);
  const rara = analizada.formato === "otro" && analizada.normalizada.length >= 6;
  // Con la patente todavía sin reconocer, el teléfono dice quién es.
  const porTelefono = conocido ? [] : clientesConTelefono(estado, telefono);
  // El nombre se pide solo si todavía no lo sabemos: el que ya tiene se cambia en su ficha.
  const pideNombre = !conocido?.nombre && !porTelefono.some((c) => c.nombre);

  const escribirPatente = (valor: string) => {
    const nueva = valor.toUpperCase();
    const cliente = estado.clientes.find((c) => c.autos.includes(normalizarPatente(nueva)));
    setPatente(nueva);
    // El error era de la patente anterior: si se corrige, no puede quedar pegado.
    if (errores.patente) setErrores((previos) => ({ ...previos, patente: undefined }));
    // Si el auto ya vino, el teléfono no se vuelve a pedir. Si la patente dejó de
    // ser la de ese cliente, su teléfono se va: el aviso le llegaría a otro.
    // Lo mismo con su nota.
    if (cliente) {
      setTelefono(cliente.telefono);
      setNota(cliente.nota ?? "");
    } else if (conocido) {
      if (telefono === conocido.telefono) setTelefono("");
      if (nota === (conocido.nota ?? "")) setNota("");
    }
  };

  const enviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const resultado = cargarAuto(estado, { patente, telefono, servicio, local, extras, nota, nombre: pideNombre ? nombre : "" });
    if (!resultado.ok) {
      setErrores(resultado.errores);
      const primero = (["patente", "telefono", "servicio", "extras"] as const).find((c) => resultado.errores[c]);
      if (primero === "servicio") document.querySelector<HTMLInputElement>('input[name="servicio"]')?.focus();
      else if (primero === "extras") document.querySelector<HTMLInputElement>('input[name="adicionales"]')?.focus();
      else document.getElementById(`campo-${primero}`)?.focus();
      return;
    }
    hacer(() => resultado.estado, { texto: `${normalizarPatente(patente)} cargado en ${nombreLocal(local)}.` });
    setPatente("");
    setTelefono("");
    setServicio(null);
    setExtras([]);
    setNota("");
    setNombre("");
    setErrores({});
    setMasAbierto(false);
    alCargar();
  };

  return (
    <form onSubmit={enviar} noValidate>
      <div className="grid @sm:grid-cols-2 @sm:gap-x-4 @2xl:grid-cols-1">
      <Renglon rotulo="Patente" para="campo-patente">
        <input
          id="campo-patente"
          value={patente}
          onChange={(e) => escribirPatente(e.target.value)}
          placeholder="AA 000 AA"
          maxLength={12}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={Boolean(errores.patente)}
          aria-describedby="ayuda-patente error-patente"
          className="campo font-cartel text-2xl! font-bold tracking-wide placeholder:text-lg placeholder:font-normal placeholder:tracking-normal @2xl:max-w-xs"
        />
        <p id="ayuda-patente" className="mt-1.5 text-tinta-suave empty:hidden">
          {conocido && ultimo?.listo
            ? `${conocido.nombre ?? "Ya es cliente"}. Último lavado ${haceCuanto(ultimo.listo, estado.ahora)}, en ${nombreLocal(ultimo.local)}.`
            : rara ? "No parece una patente argentina. Revisala; si está bien, seguí." : null}
        </p>
        <Error id="error-patente" texto={errores.patente} />
      </Renglon>

      <Renglon rotulo="WhatsApp" para="campo-telefono">
        <input
          id="campo-telefono"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          value={telefono}
          onChange={(e) => setTelefono(e.target.value)}
          placeholder="351 555 1234"
          maxLength={24}
          aria-invalid={Boolean(errores.telefono)}
          aria-describedby="ayuda-telefono error-telefono"
          className="campo font-mono text-base! tabular-nums @2xl:max-w-xs"
        />
        <div id="ayuda-telefono" aria-live="polite">
          {porTelefono.map((c) => (
            <div key={c.id} className="mt-1.5 text-tinta-suave">
              <p className="flex flex-wrap items-center gap-x-3">
                Ya vino{c.nombre ? `: ${c.nombre}` : ""}.
                {c.autos.map((p) => (
                  <button key={p} type="button" onClick={() => escribirPatente(p)} className="font-medium text-tinta underline decoration-tinta-tenue underline-offset-2">
                    Usar {p}
                  </button>
                ))}
              </p>
              {normalizarPatente(patente) ? <p>Si trae otro auto, se suma a su ficha.</p> : null}
            </div>
          ))}
        </div>
        <Error id="error-telefono" texto={errores.telefono} />
      </Renglon>
      </div>

      <ElegirServicio catalogo={catalogo} servicio={servicio} error={errores.servicio} onServicio={setServicio} />

      <details
        open={masAbierto || extras.length > 0 || nota !== "" || (pideNombre && nombre !== "")}
        onToggle={(e) => setMasAbierto(e.currentTarget.open)}
        className="group border-b border-borde"
      >
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 font-medium [&::-webkit-details-marker]:hidden">
          <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-tinta-suave transition-transform group-open:rotate-90">
            <path d="m9 18 6-6-6-6" />
          </svg>
          {pideNombre ? "Nombre, adicionales y nota" : "Adicionales y nota"}
          <span className="ml-auto truncate font-normal text-tinta-suave">
            {[pideNombre && nombre.trim() ? nombre.trim() : "", extras.length > 0 ? `${extras.length} ${extras.length === 1 ? "adicional" : "adicionales"}` : "", nota ? "con nota" : ""].filter(Boolean).join(" · ") || "Opcional"}
          </span>
        </summary>
        {pideNombre ? (
          <Renglon rotulo="Nombre" detalle="Para saludarlo por su nombre" para="campo-nombre">
            <input
              id="campo-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej.: Jorge Paz"
              maxLength={60}
              autoComplete="off"
              className="campo"
            />
          </Renglon>
        ) : null}
        <ElegirAdicionales catalogo={catalogo} extras={extras} onExtras={setExtras} />
        <Error id="error-extras" texto={errores.extras} />
      <Renglon rotulo="Nota" detalle="Queda en la ficha" para="campo-nota">
        <input
          id="campo-nota"
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          placeholder="Ej.: sin siliconas, no tocar el baúl"
          maxLength={80}
          autoComplete="off"
          className="campo"
        />
      </Renglon>
      </details>

      {/* En la computadora, el botón arranca donde arrancan los campos. */}
      <div className="flex flex-col-reverse gap-3 pt-5 @sm:flex-row @sm:items-center @sm:gap-6 @2xl:pl-[calc(9rem+1.5rem)] bajita:pt-4">
        <button type="submit" className="boton boton-fuerte shrink-0 text-lg whitespace-nowrap @sm:px-8">Cargar en {nombreLocal(local)}</button>
        <TotalTrabajo catalogo={catalogo} servicio={servicio} extras={extras} descuento={descuentoDeLaCarga(estado, local, patente, telefono || conocido?.telefono || "")} />
      </div>
    </form>
  );
}
