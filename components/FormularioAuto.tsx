import { useState } from "react";
import { cargarAuto, type ErroresAuto } from "@/lib/acciones";
import { clientesConTelefono, ultimoLavado } from "@/lib/consultas";
import { haceCuanto } from "@/lib/formato";
import { subirAlPrincipio } from "@/lib/navegador";
import { nombreLocal } from "@/lib/negocio";
import { analizarPatente, normalizarPatente } from "@/lib/patente";
import type { Estado, ExtraId, LocalId, ServicioId } from "@/lib/tipos";
import type { Hacer } from "./Demo";
import { ElegirTrabajo } from "./ElegirTrabajo";

const Error = ({ id, texto }: { id: string; texto?: string }) =>
  texto ? <p id={id} className="mt-1.5 font-medium text-error">{texto}</p> : null;

export function FormularioAuto({ estado, hacer, local }: { estado: Estado; hacer: Hacer; local: LocalId }) {
  const [patente, setPatente] = useState("");
  const [telefono, setTelefono] = useState("");
  const [servicio, setServicio] = useState<ServicioId | null>(null);
  const [extras, setExtras] = useState<ExtraId[]>([]);
  const [nota, setNota] = useState("");
  const [errores, setErrores] = useState<ErroresAuto>({});

  const conocido = estado.clientes.find((c) => c.autos.includes(normalizarPatente(patente)));
  const ultimo = conocido && ultimoLavado(estado, conocido.id);
  const analizada = analizarPatente(patente);
  const rara = analizada.formato === "otro" && analizada.normalizada.length >= 6;
  // Con la patente todavía sin reconocer, el teléfono dice quién es.
  const porTelefono = conocido ? [] : clientesConTelefono(estado, telefono);

  const escribirPatente = (valor: string) => {
    const nueva = valor.toUpperCase();
    const cliente = estado.clientes.find((c) => c.autos.includes(normalizarPatente(nueva)));
    setPatente(nueva);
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
    const resultado = cargarAuto(estado, { patente, telefono, servicio, local, extras, nota });
    if (!resultado.ok) {
      setErrores(resultado.errores);
      const primero = (["patente", "telefono", "servicio"] as const).find((c) => resultado.errores[c]);
      document.getElementById(primero === "servicio" ? "servicio-tradicional" : `campo-${primero}`)?.focus();
      return;
    }
    hacer(() => resultado.estado, { texto: `${normalizarPatente(patente)} cargado en ${nombreLocal(local)}.` });
    setPatente("");
    setTelefono("");
    setServicio(null);
    setExtras([]);
    setNota("");
    setErrores({});
    subirAlPrincipio();
  };

  return (
    <form onSubmit={enviar} noValidate className="space-y-4 lg:space-y-3">
      {/* Patente y WhatsApp lado a lado: en la notebook el formulario entra sin bajar. */}
      <div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="campo-patente" className="mb-1 block font-medium">Patente</label>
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
              className="campo font-cartel text-2xl! font-bold tracking-wide placeholder:text-lg placeholder:font-normal placeholder:tracking-normal"
            />
          </div>
          <div>
            <label htmlFor="campo-telefono" className="mb-1 block font-medium">WhatsApp</label>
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
              className="campo font-mono text-base! tabular-nums"
            />
          </div>
        </div>
        <p id="ayuda-patente" className="mt-1.5 text-tinta-suave empty:hidden">
          {conocido && ultimo?.listo
            ? `${conocido.nombre ?? "Ya es cliente"}. Último lavado ${haceCuanto(ultimo.listo, estado.ahora)}, en ${nombreLocal(ultimo.local)}.`
            : rara ? "No parece una patente argentina. Revisala; si está bien, seguí." : null}
        </p>
        <Error id="error-patente" texto={errores.patente} />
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
      </div>

      <ElegirTrabajo
        servicio={servicio}
        extras={extras}
        descuento={conocido?.descuento ?? null}
        error={errores.servicio}
        onServicio={setServicio}
        onExtras={setExtras}
      />

      <div>
        <label htmlFor="campo-nota" className="mb-1 block font-medium">
          Nota <span className="font-normal text-tinta-suave">(queda guardada)</span>
        </label>
        <input
          id="campo-nota"
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          placeholder="Ej.: sin siliconas, no tocar el baúl"
          maxLength={80}
          autoComplete="off"
          className="campo"
        />
      </div>

      <button type="submit" className="boton boton-claro w-full text-lg">Cargar en {nombreLocal(local)}</button>
    </form>
  );
}
