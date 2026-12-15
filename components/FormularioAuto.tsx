import { useState } from "react";
import { cargarAuto, type ErroresAuto } from "@/lib/acciones";
import { clientesConTelefono, descuentoDeLaCarga, ultimoLavado } from "@/lib/consultas";
import { haceCuanto } from "@/lib/formato";
import { nombreLocal } from "@/lib/negocio";
import { analizarPatente, normalizarPatente } from "@/lib/patente";
import type { Estado, ExtraId, LocalId, ServicioId } from "@/lib/tipos";
import type { Hacer } from "./Demo";
import { CampoTelefono } from "./CampoTelefono";
import { DatosOpcionalesAuto } from "./DatosOpcionalesAuto";
import { ElegirServicio, TotalTrabajo } from "./ElegirTrabajo";
import { Error } from "./ErrorDeCampo";
import { Renglon } from "./Renglon";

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

      <CampoTelefono
        telefono={telefono}
        setTelefono={setTelefono}
        error={errores.telefono}
        porTelefono={porTelefono}
        patente={patente}
        escribirPatente={escribirPatente}
      />
      </div>

      <ElegirServicio catalogo={catalogo} servicio={servicio} error={errores.servicio} onServicio={setServicio} />

      <DatosOpcionalesAuto
        catalogo={catalogo}
        pideNombre={pideNombre}
        nombre={nombre}
        setNombre={setNombre}
        extras={extras}
        setExtras={setExtras}
        errorExtras={errores.extras}
        nota={nota}
        setNota={setNota}
        masAbierto={masAbierto}
        setMasAbierto={setMasAbierto}
      />

      {/* En la computadora, el botón arranca donde arrancan los campos. */}
      <div className="flex flex-col-reverse gap-3 pt-5 @sm:flex-row @sm:items-center @sm:gap-6 @2xl:pl-[calc(9rem+1.5rem)] bajita:pt-4">
        <button type="submit" className="boton boton-fuerte shrink-0 text-lg whitespace-nowrap @sm:px-8">Cargar en {nombreLocal(local)}</button>
        <TotalTrabajo catalogo={catalogo} servicio={servicio} extras={extras} descuento={descuentoDeLaCarga(estado, local, patente, telefono || conocido?.telefono || "")} />
      </div>
    </form>
  );
}
