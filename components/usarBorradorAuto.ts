import { useState } from "react";
import type { ErroresAuto } from "@/lib/acciones";
import { clienteDeLaCarga, clientesConTelefono, nombreDeLaCarga, ultimoLavado } from "@/lib/consultas";
import { analizarPatente, normalizarPatente } from "@/lib/patente";
import { normalizarTelefono } from "@/lib/telefono";
import type { Cliente, Estado, ExtraId, ServicioId } from "@/lib/tipos";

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
 * La nota del borrador cuando cambia el cliente reconocido, por patente o por
 * teléfono (QA total, S1): entra la suya. Si deja de reconocerse, se va la que
 * vino sola (`guardada`) y queda lo escrito a mano; la guardada de uno nunca pasa a otro.
 */
function notaAlCambiarCliente(nota: string, guardada: string, antes: Cliente | undefined, ahora: Cliente | undefined): string {
  // El mismo: sin tocar, la de ahora (otro equipo pudo cambiarla); escrita a mano, queda.
  if (antes?.id === ahora?.id) return nota === guardada ? (ahora?.nota ?? "") : nota;
  const suya = ahora?.nota ?? "";
  // Sin tocar, o la del otro corregida: se va con el otro. Escrita de cero, no se pierde: se suma a la suya.
  if (nota === guardada || guardada !== "") return suya;
  return suya && nota.trim() ? `${suya}, ${nota.trim()}` : suya || nota;
}

/**
 * Lo que el encargado va escribiendo del auto que entra. Vive arriba de las
 * secciones (QA total, S4): ni cerrar «Cargar auto» ni ir a otra borra lo escrito («Seguir con …»). `servicioInicial`: el que viene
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
  // La nota del cliente reconocido, como vino: sin tocarla, la carga no la manda.
  const [notaGuardada, setNotaGuardada] = useState("");
  const [nombre, setNombre] = useState("");
  // Opcional (reunión 16/12): el modelo, como lo reconoce el equipo.
  const [modelo, setModelo] = useState("");
  // A qué hora lo retira («18:30»): obligatoria en las cargas nuevas de lavado (hora de salida, S6).
  const [salida, setSalida] = useState("");
  // Cuánto va a tardar, en minutos. `horaCalculada`: la hora de retiro sale de ahí y no de `salida`, hasta que se escribe otra.
  const [duracion, setDuracion] = useState<number>();
  const [horaCalculada, setHoraCalculada] = useState(false);
  // La hora que se tomó de «Puede estar» sin duración: también la calculó la app, mientras no se cambie.
  const [horaTomada, setHoraTomada] = useState("");
  // «Espera en el local» (hora de salida, S6): la salida es la hora sugerida al cargar.
  const [esperaEnLocal, setEsperaEnLocal] = useState(false);
  // El último nombre que precargamos: si el encargado no lo tocó, se puede reemplazar.
  const [precargado, setPrecargado] = useState("");
  // Plegado para que la carga entre sin bajar; se abre solo si ya trae algo.
  const [masAbierto, setMasAbierto] = useState(false);
  const [errores, setErrores] = useState<ErroresAuto>({});

  /** El error se va al corregir su campo (QA total, S5). */
  const corregir = (...campos: (keyof ErroresAuto)[]) => {
    if (campos.some((c) => errores[c])) setErrores((previos) => ({ ...previos, ...Object.fromEntries(campos.map((c) => [c, undefined])) }));
  };

  const conocido = estado.clientes.find((c) => c.autos.includes(normalizarPatente(patente)));
  const ultimo = conocido && ultimoLavado(estado, conocido.id);
  // Con la patente todavía sin reconocer, el teléfono dice quién es.
  const porTelefono = conocido ? [] : clientesConTelefono(estado, telefono);
  const guardado = nombreDeLaCarga(estado, patente, telefono);

  // El nombre guardado del cliente que se reconoce, sin pisar lo que escribió el encargado, y su nota.
  const precargar = (p: string, t: string) => {
    const nuevo = nombreDeLaCarga(estado, p, t);
    if (nombre === precargado) setNombre(nuevo);
    setPrecargado(nuevo);
    const cliente = clienteDeLaCarga(estado, p, t);
    setNota(notaAlCambiarCliente(nota, notaGuardada, clienteDeLaCarga(estado, patente, telefono), cliente));
    setNotaGuardada(cliente?.nota ?? "");
    if (nuevo) corregir("nombre");
  };
  const escribirTelefono = (valor: string) => {
    setTelefono(valor);
    setEscrito(valor);
    corregir("telefono");
    precargar(patente, valor);
  };
  const escribirNombre = (valor: string) => {
    setNombre(valor);
    corregir("nombre");
  };
  const elegirServicio = (id: ServicioId) => {
    setServicio(id);
    corregir("servicio");
  };

  /** Una hora puesta a mano gana sobre la calculada: vale lo último que se tocó. */
  const escribirSalida = (valor: string) => {
    setSalida(valor);
    setHoraCalculada(false);
  };
  const tomarHora = (valor: string) => {
    escribirSalida(valor);
    setHoraTomada(valor);
  };
  const calcularHora = () => {
    setSalida("");
    setHoraCalculada(true);
    corregir("salida");
  };
  /** Elegir una duración vuelve a calcular la hora. Al sacarla se va la hora que salió de ella, no una puesta a mano. */
  const elegirDuracion = (minutos?: number) => {
    setDuracion(minutos);
    if (minutos === undefined) setHoraCalculada(false);
    else calcularHora();
  };

  /** El modelo con que vino la última vez ese auto, si se anotó. */
  const modeloAnterior = (p: string) => estado.lavados.findLast((l) => l.patente === normalizarPatente(p) && l.modelo)?.modelo ?? "";

  const escribirPatente = (valor: string) => {
    const nueva = valor.toUpperCase();
    // Si el auto ya vino con su modelo, viene escrito; si la patente cambia, el modelo de la otra se va.
    const previo = modeloAnterior(nueva);
    if (previo) setModelo(previo);
    else if (modelo === modeloAnterior(patente)) setModelo("");
    setPatente(nueva);
    // El error era de la patente anterior: si se corrige, no puede quedar pegado.
    corregir("patente");
    // Si el auto ya vino, el teléfono no se vuelve a pedir; si la patente dejó de
    // ser la de ese cliente, su teléfono y su nota se van (vuelve lo escrito a mano).
    const tel = telefonoAlCambiarPatente(estado, { patente, telefono, escrito }, nueva);
    // Uno bien escrito ya no está mal: era de otro cliente que el de la patente (S2).
    if (normalizarTelefono(tel)) corregir("telefono");
    setTelefono(tel);
    precargar(nueva, tel);
  };

  /** El auto pasa a este cliente (QA total, S24): vienen su nombre y su nota, como al reconocerlo. */
  const alPasar = (cliente: Cliente) => {
    corregir("telefono", "nombre");
    setNombre(cliente.nombre ?? "");
    setPrecargado(cliente.nombre ?? "");
    setNota(notaAlCambiarCliente(nota, notaGuardada, conocido, cliente));
    setNotaGuardada(cliente.nota ?? "");
  };

  const vaciar = () => {
    setPatente("");
    setTelefono("");
    setEscrito("");
    setServicio(servicioInicial);
    setExtras([]);
    setNota("");
    setNotaGuardada("");
    setNombre("");
    setModelo("");
    setSalida("");
    setDuracion(undefined);
    setHoraCalculada(false);
    setHoraTomada("");
    setEsperaEnLocal(false);
    setPrecargado("");
    setErrores({});
    setMasAbierto(false);
  };

  // Lo que dice el botón con la carga a medias: «Seguir con AB 123 CD».
  const p = analizarPatente(patente);
  const aMedias = p.error === null
    ? (p.normalizada.match(/[A-Z]+|\d+/g) ?? []).join(" ")
    : patente.trim() || (telefono.trim() || nombre.trim() || modelo.trim() || salida || duracion !== undefined || esperaEnLocal || servicio !== servicioInicial ? "la carga" : "");
  // Al abrir, el cursor va a lo que falta: la patente, el teléfono o, si ya vino, el servicio.
  const primerCampo = !patente.trim() ? "#campo-patente" : conocido ? 'input[name="servicio"]' : "#campo-telefono";

  return {
    patente, telefono, servicio, extras, nota, notaGuardada, nombre, modelo, salida, duracion, horaCalculada, tomada: salida !== "" && salida === horaTomada, esperaEnLocal, masAbierto, errores,
    conocido, ultimo, porTelefono, guardado, aMedias, primerCampo,
    escribirPatente, escribirTelefono, escribirNombre, setModelo, setSalida: escribirSalida, setDuracion: elegirDuracion, calcularHora, tomarHora, setEsperaEnLocal, setServicio: elegirServicio, setExtras, setNota, setMasAbierto, setErrores, vaciar, alPasar,
  };
}

export type BorradorAuto = ReturnType<typeof useBorradorAuto>;
