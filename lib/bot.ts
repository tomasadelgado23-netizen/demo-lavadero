import { avisar, buscarCliente, cambiarCliente, escribir, escribirDueno, pasarUnMinuto } from "./cambios";
import { cortarSeguimiento } from "./seguimiento";
import { cierreDelDia, clientesDormidos, resumenDelDia } from "./consultas";
import { MINUTO } from "./formato";
import { interpretarCliente, interpretarDueno } from "./interprete";
import * as mensajes from "./mensajes";
import { ABRE, CIERRA, nombreLocal } from "./negocio";
import type { Estado, ReservaParcial } from "./tipos";

/** Sin horario pedido, se reserva a la mañana. */
const HORARIO_POR_DEFECTO = 10 * 60;

export function recibirDeCliente(e: Estado, clienteId: string, entrada: string): Estado {
  const texto = entrada.trim();
  if (texto === "") return e;
  const x = escribir(pasarUnMinuto(e), clienteId, { de: "cliente", texto });
  const contestar = (estado: Estado, respuesta: string) =>
    escribir(estado, clienteId, { de: "bot", texto: respuesta });

  const previa = x.pendientes[clienteId];
  const intencion = interpretarCliente(texto, x.ahora, previa !== undefined && previa.local === null);

  switch (intencion.tipo) {
    case "duda":
      return pasarAPersona(x, clienteId, texto);
    case "baja":
      return contestar(cambiarCliente(x, clienteId, { sinPromos: true }), mensajes.bajaConfirmada);
    case "no":
      return contestar(guardarParcial(x, clienteId, null), mensajes.otraVez);
    case "gracias":
      return contestar(x, mensajes.deNada);
    case "si":
      return seguirReserva(x, clienteId, previa ?? { dia: null, minutos: null, local: null });
    case "reserva":
      return seguirReserva(x, clienteId, {
        dia: intencion.dia ?? previa?.dia ?? null,
        minutos: intencion.minutos ?? previa?.minutos ?? null,
        local: intencion.local ?? previa?.local ?? null,
      });
  }
}

function guardarParcial(e: Estado, clienteId: string, parcial: ReservaParcial | null): Estado {
  const pendientes = { ...e.pendientes };
  if (parcial) pendientes[clienteId] = parcial;
  else delete pendientes[clienteId];
  return { ...e, pendientes };
}

/** Pide solo lo que falta; con día y local, confirma. */
function seguirReserva(e: Estado, clienteId: string, r: ReservaParcial): Estado {
  const preguntar = (parcial: ReservaParcial, pregunta: string) =>
    escribir(guardarParcial(e, clienteId, parcial), clienteId, { de: "bot", texto: pregunta });

  if (r.minutos !== null && (r.minutos < ABRE || r.minutos >= CIERRA)) {
    return preguntar({ ...r, minutos: null }, mensajes.cerradoAEsaHora);
  }
  if (r.dia === null) return preguntar(r, r.local === null ? mensajes.pedirDiaYLocal : mensajes.pedirDia);
  const minutos = r.minutos ?? HORARIO_POR_DEFECTO;
  if (r.dia + minutos * MINUTO <= e.ahora) {
    return preguntar({ ...r, dia: null, minutos: null }, mensajes.yaPaso);
  }
  if (r.local === null) return preguntar(r, mensajes.pedirLocal);

  const descuento = buscarCliente(e, clienteId)?.descuento ?? null;
  const confirmada = escribir(guardarParcial(e, clienteId, null), clienteId, {
    de: "bot",
    texto: mensajes.reservaConfirmada(r.dia, minutos, r.local, descuento),
  });
  // Reservó: el seguimiento se corta, como si hubiera vuelto.
  return avisar(cortarSeguimiento(confirmada, clienteId), {
    clienteId,
    tipo: "reserva",
    texto: `Viene el ${mensajes.cuando(r.dia, minutos)} a ${nombreLocal(r.local)}`,
  });
}

/** Mientras espera a la persona, suma lo nuevo al mismo aviso y le dice que lo sumó: si calla, parece caído. */
function pasarAPersona(e: Estado, clienteId: string, texto: string): Estado {
  const abierto = e.avisos.find((a) => a.clienteId === clienteId && a.tipo === "persona" && !a.resuelto);
  if (abierto) {
    const sumado = { ...e, avisos: e.avisos.map((a) => (a.id === abierto.id ? { ...a, texto: `${a.texto}\n${texto}` } : a)) };
    return escribir(sumado, clienteId, { de: "bot", texto: mensajes.sumadoAPersona });
  }
  const avisado = avisar(e, { clienteId, tipo: "persona", texto });
  return escribir(avisado, clienteId, { de: "bot", texto: mensajes.paseAPersona });
}

export const resolverAviso = (e: Estado, avisoId: string): Estado => ({
  ...e,
  avisos: e.avisos.map((a) => (a.id === avisoId ? { ...a, resuelto: true } : a)),
});

export function responderAviso(e: Estado, avisoId: string, entrada: string): Estado {
  const aviso = e.avisos.find((a) => a.id === avisoId);
  const texto = entrada.trim();
  if (!aviso || texto === "") return e;
  const escrito = escribir(pasarUnMinuto(e), aviso.clienteId, { de: "encargado", texto });
  return { ...resolverAviso(escrito, avisoId), clienteActivo: aviso.clienteId };
}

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
