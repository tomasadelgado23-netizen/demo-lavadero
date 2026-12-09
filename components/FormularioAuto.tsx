import { useState } from "react";
import { cargarAuto, type ErroresAuto } from "@/lib/acciones";
import { ultimoLavado } from "@/lib/consultas";
import { haceCuanto, pesos } from "@/lib/formato";
import { SERVICIOS, SERVICIOS_EN_ORDEN, nombreLocal, precioCon } from "@/lib/negocio";
import { analizarPatente, normalizarPatente } from "@/lib/patente";
import type { Estado, LocalId, ServicioId } from "@/lib/tipos";
import type { Hacer } from "./Demo";

const Error = ({ id, texto }: { id: string; texto?: string }) =>
  texto ? <p id={id} className="mt-1.5 font-medium text-error">{texto}</p> : null;

export function FormularioAuto({ estado, hacer, local }: { estado: Estado; hacer: Hacer; local: LocalId }) {
  const [patente, setPatente] = useState("");
  const [telefono, setTelefono] = useState("");
  const [servicio, setServicio] = useState<ServicioId | null>(null);
  const [errores, setErrores] = useState<ErroresAuto>({});

  const conocido = estado.clientes.find((c) => c.patente === normalizarPatente(patente));
  const ultimo = conocido && ultimoLavado(estado, conocido.id);
  const analizada = analizarPatente(patente);
  const rara = analizada.formato === "otro" && analizada.normalizada.length >= 6;

  const escribirPatente = (valor: string) => {
    const nueva = valor.toUpperCase();
    const cliente = estado.clientes.find((c) => c.patente === normalizarPatente(nueva));
    setPatente(nueva);
    // Si el auto ya vino, el teléfono no se vuelve a pedir. Si la patente dejó de
    // ser la de ese cliente, su teléfono se va: el aviso le llegaría a otro.
    if (cliente) setTelefono(cliente.telefono);
    else if (conocido && telefono === conocido.telefono) setTelefono("");
  };

  const enviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const resultado = cargarAuto(estado, { patente, telefono, servicio, local });
    if (!resultado.ok) {
      setErrores(resultado.errores);
      const primero = (["patente", "telefono", "servicio"] as const).find((c) => resultado.errores[c]);
      document.getElementById(primero === "servicio" ? "servicio-exterior" : `campo-${primero}`)?.focus();
      return;
    }
    hacer(() => resultado.estado, { texto: `${normalizarPatente(patente)} cargado en ${nombreLocal(local)}.` });
    setPatente("");
    setTelefono("");
    setServicio(null);
    setErrores({});
  };

  return (
    <form onSubmit={enviar} noValidate className="space-y-4 bajita:space-y-3">
      <div>
        <label htmlFor="campo-patente" className="mb-1 block font-semibold">Patente</label>
        <input
          id="campo-patente"
          value={patente}
          onChange={(e) => escribirPatente(e.target.value)}
          placeholder="Ej.: AA 000 AA"
          maxLength={12}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={Boolean(errores.patente)}
          aria-describedby="ayuda-patente error-patente"
          className="campo font-cartel text-3xl! font-bold tracking-wide placeholder:text-xl placeholder:font-normal placeholder:tracking-normal"
        />
        <p id="ayuda-patente" className="mt-1.5 text-tinta-suave empty:hidden">
          {conocido && ultimo?.listo
            ? `${conocido.nombre ?? "Ya es cliente"}. Último lavado ${haceCuanto(ultimo.listo, estado.ahora)}, en ${nombreLocal(ultimo.local)}.`
            : rara ? "No parece una patente argentina. Revisala; si está bien, seguí." : null}
        </p>
        <Error id="error-patente" texto={errores.patente} />
      </div>

      <div>
        <label htmlFor="campo-telefono" className="mb-1 block font-semibold">WhatsApp del cliente</label>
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
          aria-describedby="error-telefono"
          className="campo tabular-nums"
        />
        <Error id="error-telefono" texto={errores.telefono} />
      </div>

      <fieldset aria-describedby="error-servicio">
        <legend className="mb-1 font-semibold">Servicio</legend>
        <div className="grid grid-cols-2 gap-2">
          {SERVICIOS_EN_ORDEN.map((id) => (
            <label
              key={id}
              className={`flex min-h-16 cursor-pointer flex-col justify-center rounded-lg px-2.5 py-2 bajita:min-h-14 bajita:py-1.5 leading-tight ring-inset has-focus-visible:outline-3 has-focus-visible:outline-petroleo-claro ${
                servicio === id ? "bg-petroleo text-superficie ring-2 ring-petroleo" : "bg-superficie ring-1 ring-borde-fuerte"
              }`}
            >
              <input
                id={`servicio-${id}`}
                type="radio"
                name="servicio"
                checked={servicio === id}
                onChange={() => setServicio(id)}
                className="sr-only"
              />
              <span className="font-semibold">{SERVICIOS[id].nombre}</span>
              <span className="tabular-nums">{pesos(precioCon(id, conocido?.descuento ?? null))}</span>
            </label>
          ))}
        </div>
        {conocido?.descuento ? (
          <p className="mt-2 rounded-md bg-gamuza-suave px-3 py-2 font-medium">
            Tiene {conocido.descuento}% de descuento por la promo. Ya está aplicado.
          </p>
        ) : null}
        <Error id="error-servicio" texto={errores.servicio} />
      </fieldset>

      <button type="submit" className="boton boton-principal w-full text-lg">Cargar auto</button>
    </form>
  );
}
