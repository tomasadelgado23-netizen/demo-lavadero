import { avisar, buscarCliente, cambiarCliente, cambiarLocal, delLocal, escribir, escribirDueno, pasarUnMinuto } from "./cambios";
import { cortarSeguimiento } from "./seguimiento";
import { cierreDelDia, clientesDormidos, resumenDelDia } from "./consultas";
import { MINUTO } from "./formato";
import { interpretarCliente, interpretarDueno } from "./interprete";
import * as mensajes from "./mensajes";
import { ABRE, CIERRA, nombreLocal } from "./negocio";
import type { Estado, LocalId, ReservaParcial } from "./tipos";

/** Sin horario pedido, se reserva a la mañana. */
const HORARIO_POR_DEFECTO = 10 * 60;

/** Un mensaje del cliente al WhatsApp de `local`: ese es el local de la reserva, sin preguntarlo (S32). */
export function recibirDeCliente(e: Estado, local: LocalId, clienteId: string, entrada: string): Estado {
  const texto = entrada.trim();
  if (texto === "") return e;
  const x = escribir(pasarUnMinuto(e), local, clienteId, { de: "cliente", texto });
  const contestar = (estado: Estado, respuesta: string) =>
    escribir(estado, local, clienteId, { de: "bot", texto: respuesta });

  const previa = delLocal(x, local).pendientes[clienteId];
  const intencion = interpretarCliente(texto, x.ahora);

  switch (intencion.tipo) {
    case "duda":
      return pasarAPersona(x, local, clienteId, texto);
    case "baja":
      // La baja vale para los dos locales: la persona es una.
      return contestar(cambiarCliente(x, clienteId, { sinPromos: true }), mensajes.bajaConfirmada);
    case "no":
      return contestar(guardarParcial(x, local, clienteId, null), mensajes.otraVez);
    case "gracias":
      return contestar(x, mensajes.deNada);
    case "si":
      return seguirReserva(x, local, clienteId, previa ?? { dia: null, minutos: null });
    case "reserva":
      return seguirReserva(x, local, clienteId, {
        dia: intencion.dia ?? previa?.dia ?? null,
        minutos: intencion.minutos ?? previa?.minutos ?? null,
      });
  }
}

function guardarParcial(e: Estado, local: LocalId, clienteId: string, parcial: ReservaParcial | null): Estado {
  return cambiarLocal(e, local, (d) => {
    const pendientes = { ...d.pendientes };
    if (parcial) pendientes[clienteId] = parcial;
    else delete pendientes[clienteId];
    return { pendientes };
  });
}

/** Pide solo lo que falta; con el día, confirma en el local del número. */
function seguirReserva(e: Estado, local: LocalId, clienteId: string, r: ReservaParcial): Estado {
  const preguntar = (parcial: ReservaParcial, pregunta: string) =>
    escribir(guardarParcial(e, local, clienteId, parcial), local, clienteId, { de: "bot", texto: pregunta });

  if (r.minutos !== null && (r.minutos < ABRE || r.minutos >= CIERRA)) {
    return preguntar({ ...r, minutos: null }, mensajes.cerradoAEsaHora);
  }
  if (r.dia === null) return preguntar(r, mensajes.pedirDia);
  const minutos = r.minutos ?? HORARIO_POR_DEFECTO;
  if (r.dia + minutos * MINUTO <= e.ahora) {
    return preguntar({ dia: null, minutos: null }, mensajes.yaPaso);
  }

  const descuento = buscarCliente(e, clienteId)?.descuento ?? null;
  const confirmada = escribir(guardarParcial(e, local, clienteId, null), local, clienteId, {
    de: "bot",
    texto: mensajes.reservaConfirmada(r.dia, minutos, local, descuento),
  });
  // Reservó: el seguimiento de este local se corta, como si hubiera vuelto.
  return avisar(cortarSeguimiento(confirmada, local, clienteId), local, {
    clienteId,
    tipo: "reserva",
    texto: `Viene el ${mensajes.cuando(r.dia, minutos)} a ${nombreLocal(local)}`,
    // Pasado ese día, `vencerReservas` mira si vino.
    reserva: { dia: r.dia, minutos, revisada: false },
  });
}

/** Mientras espera a la persona, suma lo nuevo al mismo aviso y le dice que lo sumó: si calla, parece caído. */
function pasarAPersona(e: Estado, local: LocalId, clienteId: string, texto: string): Estado {
  const abierto = delLocal(e, local).avisos.find((a) => a.clienteId === clienteId && a.tipo === "persona" && !a.resuelto);
  if (abierto) {
    const sumado = cambiarLocal(e, local, (d) => ({
      avisos: d.avisos.map((a) => (a.id === abierto.id ? { ...a, texto: `${a.texto}\n${texto}` } : a)),
    }));
    return escribir(sumado, local, clienteId, { de: "bot", texto: mensajes.sumadoAPersona });
  }
  const avisado = avisar(e, local, { clienteId, tipo: "persona", texto });
  return escribir(avisado, local, clienteId, { de: "bot", texto: mensajes.paseAPersona });
}

export const resolverAviso = (e: Estado, local: LocalId, avisoId: string): Estado =>
  cambiarLocal(e, local, (d) => ({ avisos: d.avisos.map((a) => (a.id === avisoId ? { ...a, resuelto: true } : a)) }));

export function responderAviso(e: Estado, local: LocalId, avisoId: string, entrada: string): Estado {
  const aviso = delLocal(e, local).avisos.find((a) => a.id === avisoId);
  const texto = entrada.trim();
  if (!aviso || texto === "") return e;
  const escrito = escribir(pasarUnMinuto(e), local, aviso.clienteId, { de: "encargado", texto });
  return cambiarLocal(resolverAviso(escrito, local, avisoId), local, { clienteActivo: aviso.clienteId });
}

/** El dueño es uno: pregunta por los dos locales. */
export function recibirDeDueno(e: Estado, entrada: string): Estado {
  const texto = entrada.trim();
  if (texto === "") return e;
  const x = escribirDueno(pasarUnMinuto(e), { de: "dueno", texto });
  const respuestas = {
    facturacion: () => mensajes.facturacionHoy(resumenDelDia(x), x.ahora),
    dormidos: () => mensajes.quienNoVuelve(clientesDormidos(x)),
    caja: () => mensajes.caja(cierreDelDia(x), x.ahora),
    duda: () => mensajes.duenoNoEntiendo,
  };
  return escribirDueno(x, { de: "bot", texto: respuestas[interpretarDueno(texto)]() });
}
