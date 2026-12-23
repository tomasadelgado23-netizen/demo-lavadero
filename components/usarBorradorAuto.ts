import { useState } from "react";
import type { ErroresAuto } from "@/lib/acciones";
import { clientesConTelefono, nombreDeLaCarga, ultimoLavado } from "@/lib/consultas";
import { analizarPatente, normalizarPatente } from "@/lib/patente";
import type { Estado, ExtraId, ServicioId } from "@/lib/tipos";

/**
 * El teléfono del borrador cuando cambia la patente. Si el auto ya vino, va el
 * de su cliente. Si la patente dejó de ser la de ese cliente, su teléfono se va
 * (el aviso le llegaría a otro) y vuelve el que escribió el encargado (`escrito`).
 */
export function telefonoAlCambiarPatente(estado: Estado, antes: { patente: string; telefono: string; escrito: string }, nueva: string): string {
  const cliente = estado.clientes.find((c) => c.autos.includes(normalizarPatente(nueva)));
  if (cliente) return cliente.telefono;
  const conocido = estado.clientes.find((c) => c.autos.includes(normalizarPatente(antes.patente)));
  if (conocido && antes.telefono === conocido.telefono) return antes.escrito;
  return antes.telefono;
}

/**
 * Lo que el encargado va escribiendo del auto que entra. Vive en el Mostrador y
 * no en la hoja: cerrar «Entra un auto» no borra lo escrito («Seguir con …»), y
 * la patente rápida de arriba lo puede empezar. `servicioInicial`: el que viene
 * elegido (en Detailing, «Detailing»), también después de vaciar.
 */
export function useBorradorAuto(estado: Estado, servicioInicial: ServicioId | null = null) {
  const [patente, setPatente] = useState("");
  const [telefono, setTelefono] = useState("");
  // El teléfono que escribió el encargado (QA 23/12, S5): corregir una patente ajena no lo borra.
  const [escrito, setEscrito] = useState("");
  const [servicio, setServicio] = useState<ServicioId | null>(servicioInicial);
  const [extras, setExtras] = useState<ExtraId[]>([]);
  const [nota, setNota] = useState("");
  const [nombre, setNombre] = useState("");
  // Opcional (reunión 16/12): el modelo, como lo reconoce el equipo.
  const [modelo, setModelo] = useState("");
  // A qué hora lo retira («18:30»): obligatoria en las cargas nuevas de lavado (hora de salida, S6).
  const [salida, setSalida] = useState("");
  // «Espera en el local» (hora de salida, S6): la salida es la hora sugerida al cargar.
  const [esperaEnLocal, setEsperaEnLocal] = useState(false);
  // El último nombre que precargamos: si el encargado no lo tocó, se puede reemplazar.
  const [precargado, setPrecargado] = useState("");
  // Plegado para que la carga entre sin bajar; se abre solo si ya trae algo.
  const [masAbierto, setMasAbierto] = useState(false);
  const [errores, setErrores] = useState<ErroresAuto>({});

  const conocido = estado.clientes.find((c) => c.autos.includes(normalizarPatente(patente)));
  const ultimo = conocido && ultimoLavado(estado, conocido.id);
  // Con la patente todavía sin reconocer, el teléfono dice quién es.
  const porTelefono = conocido ? [] : clientesConTelefono(estado, telefono);
  const guardado = nombreDeLaCarga(estado, patente, telefono);

  // El nombre guardado del cliente que se reconoce, sin pisar lo que escribió el encargado.
  const precargar = (p: string, t: string) => {
    const nuevo = nombreDeLaCarga(estado, p, t);
    if (nombre === precargado) setNombre(nuevo);
    setPrecargado(nuevo);
  };
  const escribirTelefono = (valor: string) => {
    setTelefono(valor);
    setEscrito(valor);
    precargar(patente, valor);
  };
  const escribirNombre = (valor: string) => {
    setNombre(valor);
    if (errores.nombre) setErrores((previos) => ({ ...previos, nombre: undefined }));
  };

  /** El modelo con que vino la última vez ese auto, si se anotó. */
  const modeloAnterior = (p: string) => estado.lavados.findLast((l) => l.patente === normalizarPatente(p) && l.modelo)?.modelo ?? "";

  const escribirPatente = (valor: string) => {
    const nueva = valor.toUpperCase();
    // Si el auto ya vino con su modelo, viene escrito; si la patente cambia, el modelo de la otra se va.
    const previo = modeloAnterior(nueva);
    if (previo) setModelo(previo);
    else if (modelo === modeloAnterior(patente)) setModelo("");
    const cliente = estado.clientes.find((c) => c.autos.includes(normalizarPatente(nueva)));
    setPatente(nueva);
    // El error era de la patente anterior: si se corrige, no puede quedar pegado.
    if (errores.patente) setErrores((previos) => ({ ...previos, patente: undefined }));
    // Si el auto ya vino, el teléfono no se vuelve a pedir; si la patente dejó de
    // ser la de ese cliente, su teléfono y su nota se van (vuelve lo escrito a mano).
    const tel = telefonoAlCambiarPatente(estado, { patente, telefono, escrito }, nueva);
    if (cliente) setNota(cliente.nota ?? "");
    else if (conocido && nota === (conocido.nota ?? "")) setNota("");
    setTelefono(tel);
    precargar(nueva, tel);
  };

  const vaciar = () => {
    setPatente("");
    setTelefono("");
    setEscrito("");
    setServicio(servicioInicial);
    setExtras([]);
    setNota("");
    setNombre("");
    setModelo("");
    setSalida("");
    setEsperaEnLocal(false);
    setPrecargado("");
    setErrores({});
    setMasAbierto(false);
  };

  // Lo que dice el botón con la carga a medias: «Seguir con AB 123 CD».
  const p = analizarPatente(patente);
  const aMedias = p.error === null
    ? (p.normalizada.match(/[A-Z]+|\d+/g) ?? []).join(" ")
    : patente.trim() || (telefono.trim() || nombre.trim() || modelo.trim() || salida || esperaEnLocal || servicio !== servicioInicial ? "la carga" : "");
  // Al abrir, el cursor va a lo que falta: la patente, el teléfono o, si ya vino, el servicio.
  const primerCampo = !patente.trim() ? "#campo-patente" : conocido ? 'input[name="servicio"]' : "#campo-telefono";

  return {
    patente, telefono, servicio, extras, nota, nombre, modelo, salida, esperaEnLocal, masAbierto, errores,
    conocido, ultimo, porTelefono, guardado, aMedias, primerCampo,
    escribirPatente, escribirTelefono, escribirNombre, setModelo, setSalida, setEsperaEnLocal, setServicio, setExtras, setNota, setMasAbierto, setErrores, vaciar,
  };
}

export type BorradorAuto = ReturnType<typeof useBorradorAuto>;
