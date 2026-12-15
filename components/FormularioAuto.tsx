import { useState } from "react";
import { cargarAuto, type ErroresAuto } from "@/lib/acciones";
import { clientesConTelefono, descuentoDeLaCarga, nombreDeLaCarga, ultimoLavado } from "@/lib/consultas";
import { haceCuanto } from "@/lib/formato";
import { nombreLocal } from "@/lib/negocio";
import { normalizarPatente } from "@/lib/patente";
import { avisoDeSobrecupo } from "@/lib/semana";
import type { Estado, ExtraId, LocalId, ServicioId } from "@/lib/tipos";
import type { Hacer } from "./Demo";
import { CampoNombre } from "./CampoNombre";
import { CampoPatente } from "./CampoPatente";
import { CampoTelefono } from "./CampoTelefono";
import { DatosOpcionalesAuto } from "./DatosOpcionalesAuto";
import { ElegirServicio, TotalTrabajo } from "./ElegirTrabajo";
import { IconoAlerta } from "./IconosAgenda";

/** `alCargar` corre después de cargar: el auto aparece en «Lavando», al lado. */
export function FormularioAuto(props: { estado: Estado; hacer: Hacer; local: LocalId; alCargar: () => void }) {
  const { estado, hacer, local, alCargar } = props;
  const [patente, setPatente] = useState("");
  const [telefono, setTelefono] = useState("");
  const [servicio, setServicio] = useState<ServicioId | null>(null);
  const [extras, setExtras] = useState<ExtraId[]>([]);
  const [nota, setNota] = useState("");
  const [nombre, setNombre] = useState("");
  // El último nombre que precargamos: si el encargado no lo tocó, se puede reemplazar.
  const [precargado, setPrecargado] = useState("");
  // Plegado para que la carga entre sin bajar; se abre solo si ya trae algo.
  const [masAbierto, setMasAbierto] = useState(false);
  const [errores, setErrores] = useState<ErroresAuto>({});

  // Los precios y las promos son los del local donde se carga.
  const { catalogo } = estado.locales[local];
  const conocido = estado.clientes.find((c) => c.autos.includes(normalizarPatente(patente)));
  const ultimo = conocido && ultimoLavado(estado, conocido.id);
  // Con la patente todavía sin reconocer, el teléfono dice quién es.
  const porTelefono = conocido ? [] : clientesConTelefono(estado, telefono);
  const guardado = nombreDeLaCarga(estado, patente, telefono);
  // El turno de ahora está completo: se carga igual (el que llega es real), pero queda en sobrecupo (S11).
  const sobrecupo = avisoDeSobrecupo(estado, local, patente, telefono);

  // El nombre guardado del cliente que se reconoce, sin pisar lo que escribió el encargado.
  const precargar = (p: string, t: string) => {
    const nuevo = nombreDeLaCarga(estado, p, t);
    if (nombre === precargado) setNombre(nuevo);
    setPrecargado(nuevo);
  };
  const escribirTelefono = (valor: string) => {
    setTelefono(valor);
    precargar(patente, valor);
  };
  const escribirNombre = (valor: string) => {
    setNombre(valor);
    if (errores.nombre) setErrores((previos) => ({ ...previos, nombre: undefined }));
  };

  const escribirPatente = (valor: string) => {
    const nueva = valor.toUpperCase();
    const cliente = estado.clientes.find((c) => c.autos.includes(normalizarPatente(nueva)));
    setPatente(nueva);
    // El error era de la patente anterior: si se corrige, no puede quedar pegado.
    if (errores.patente) setErrores((previos) => ({ ...previos, patente: undefined }));
    // Si el auto ya vino, el teléfono no se vuelve a pedir. Si la patente dejó de
    // ser la de ese cliente, su teléfono se va: el aviso le llegaría a otro.
    // Lo mismo con su nota.
    let tel = telefono;
    if (cliente) {
      tel = cliente.telefono;
      setNota(cliente.nota ?? "");
    } else if (conocido) {
      if (telefono === conocido.telefono) tel = "";
      if (nota === (conocido.nota ?? "")) setNota("");
    }
    setTelefono(tel);
    precargar(nueva, tel);
  };

  const enviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const resultado = cargarAuto(estado, { patente, telefono, servicio, local, extras, nota, nombre });
    if (!resultado.ok) {
      setErrores(resultado.errores);
      const primero = (["patente", "telefono", "nombre", "servicio", "extras"] as const).find((c) => resultado.errores[c]);
      if (primero === "servicio") document.querySelector<HTMLInputElement>('input[name="servicio"]')?.focus();
      else if (primero === "extras") document.querySelector<HTMLInputElement>('input[name="adicionales"]')?.focus();
      else document.getElementById(`campo-${primero}`)?.focus();
      return;
    }
    hacer(() => resultado.estado, { texto: `${normalizarPatente(patente)} cargado en ${nombreLocal(local)}.${sobrecupo ? ` ${sobrecupo}` : ""}` });
    setPatente("");
    setTelefono("");
    setServicio(null);
    setExtras([]);
    setNota("");
    setNombre("");
    setPrecargado("");
    setErrores({});
    setMasAbierto(false);
    alCargar();
  };

  return (
    <form onSubmit={enviar} noValidate>
      <div className="grid @sm:grid-cols-2 @sm:gap-x-4 @2xl:grid-cols-1">
      <CampoPatente
        patente={patente}
        escribirPatente={escribirPatente}
        error={errores.patente}
        ayuda={conocido && ultimo?.listo ? `Ya es cliente. Último lavado ${haceCuanto(ultimo.listo, estado.ahora)}, en ${nombreLocal(ultimo.local)}.` : null}
      />

      <CampoTelefono
        telefono={telefono}
        setTelefono={escribirTelefono}
        error={errores.telefono}
        porTelefono={porTelefono}
        patente={patente}
        escribirPatente={escribirPatente}
      />
      <CampoNombre nombre={nombre} setNombre={escribirNombre} guardado={guardado} error={errores.nombre} />
      </div>

      <ElegirServicio catalogo={catalogo} servicio={servicio} error={errores.servicio} onServicio={setServicio} />

      <DatosOpcionalesAuto
        catalogo={catalogo}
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
      <p role="status" className="mt-3 flex items-start gap-2 text-sm text-error empty:hidden @2xl:pl-[calc(9rem+1.5rem)]">{sobrecupo ? <><IconoAlerta chico />{sobrecupo}</> : null}</p>
    </form>
  );
}
