import { avisar, cambiarCliente, cambiarLocal, delLocal, escribir, escribirDueno, pasarUnMinuto } from "./cambios";
import { contestarConsulta } from "./consultar";
import { cierreDelDia, clientesDormidos, resumenDelDia } from "./consultas";
import { interpretarCliente, interpretarDueno, localNombrado } from "./interprete";
import * as mensajes from "./mensajes";
import { guardarParcial, seguirReserva } from "./reservar";
import type { Estado, LocalId } from "./tipos";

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
    case "saludo":
      return contestar(x, mensajes.saludoBot);
    case "consulta": {
      // Precios, horario, dirección, pago o demora, con los datos de este local o del que nombra (T9). Lo que no está, a una persona.
      const de = localNombrado(texto) ?? local;
      const respuesta = contestarConsulta(delLocal(x, de), de, intencion);
      return respuesta ? contestar(x, respuesta) : pasarAPersona(x, local, clienteId, texto);
    }
    case "si":
      return seguirReserva(x, local, clienteId, previa ?? { dia: null, minutos: null });
    case "reserva": {
      // Si nombra un local, es ahí; si no, el que ya había quedado (el que le ofreció el bot) o el del número.
      const destino = localNombrado(texto) ?? previa?.local ?? local;
      return seguirReserva(x, local, clienteId, {
        dia: intencion.dia ?? previa?.dia ?? null,
        minutos: intencion.minutos ?? previa?.minutos ?? null,
        ...(destino === local ? {} : { local: destino }),
      });
    }
  }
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
