import { DIA, MINUTO } from "../formato";
import { AGENDA_INICIAL, AVISO_LISTO_ORIGINAL, CATALOGO_INICIAL, DIAS_CERA, LOCALES, NEGOCIO, SEGUIMIENTO_INICIAL, precioCon } from "../negocio";
import { PREFIJO_EJEMPLO } from "../telefono";
import { recordatorio } from "../mensajes";
import { seguimientoDe, textoDelAviso } from "../seguimiento";
import type { Aviso, Cliente, Contacto, DatosLocal, Estado, Lavado, LocalId } from "../tipos";
import { CON_DOS_AUTOS, NO_HABITUALES, NOMBRES, NOTAS, PARA_RECONTACTAR, PREMIUM_POR_VENCER, localDe } from "./datos";
import { crearAzar, elegirMedio, elegirServicio } from "./azar";
import { HORA_INICIO, crearJornada } from "./jornada";
import { crearHistoria, gastosDe, gastosDeHistoria } from "./historia";
import { reservasDeHoy } from "./reservas";

export function crearSemilla(hoy: number): Estado {
  const azar = crearAzar(7);
  const letra = () => "ABCDEFGHJKLMNPRSTVWXYZ"[Math.floor(azar() * 22)];
  const numeros = () => String(Math.floor(azar() * 900) + 100);

  const clientes: Cliente[] = NOMBRES.map((nombre, i) => ({
    id: `c${i}`,
    nombre,
    autos: [
      i % 4 === 0 ? `${"KLMNOP"[i % 6]}${letra()}${letra()}${numeros()}` : `A${"BCDEFG"[i % 6]}${numeros()}${letra()}${letra()}`,
      // "AH" no lo usa ninguna primera patente y el número es único: no se repiten.
      ...(CON_DOS_AUTOS.includes(i) ? [`AH${100 + i}${letra()}${letra()}`] : []),
    ],
    telefono: `${PREFIJO_EJEMPLO}${String(i + 1).padStart(3, "0")}`,
    habitual: i >= NO_HABITUALES.length,
    sinPromos: false,
    descuento: null,
    promoEn: null,
    nota: i % 6 === 5 ? NOTAS[Math.floor(i / 6) % NOTAS.length] : null,
  }));

  const a = (dias: number, minutos: number) => hoy - dias * DIA + minutos * MINUTO;
  const viejos: Lavado[] = NO_HABITUALES.flatMap(({ visitas }, i) =>
    visitas.map((dias, k) => {
      const elegido = elegirServicio(azar());
      // Solo los de PREMIUM_POR_VENCER terminan en un premium: si no, a otros también se les vencería la cera.
      const conCera = elegido === "premium" || elegido === "superPremium";
      const servicio = k === 0 && PREMIUM_POR_VENCER.includes(i) ? "premium" : conCera ? "intermedio" : elegido;
      const entro = a(dias, 10 * 60 + i * 15);
      return {
        id: `v${i}-${k}`,
        clienteId: clientes[i].id,
        patente: clientes[i].autos[0],
        local: localDe(i),
        servicio,
        extras: [],
        importe: precioCon(CATALOGO_INICIAL, servicio, [], null),
        entro,
        listo: entro + 60 * MINUTO,
        cobro: { medio: elegirMedio(azar()), hora: entro + 60 * MINUTO },
      } satisfies Lavado;
    }),
  );

  // Lo que ya pasó en el seguimiento: los recordatorios que salieron y los avisos que esperan al equipo.
  const recordados = NO_HABITUALES.flatMap(({ visitas, recordado }, i) => {
    if (recordado === undefined) return [];
    const anterior = visitas.find((d) => d > recordado) ?? recordado;
    return [{ cliente: clientes[i], local: localDe(i), hora: a(recordado, 11 * 60), dias: anterior - recordado }];
  });
  const enOrden = recordados.toSorted((x, y) => x.hora - y.hora);
  // Cada recordatorio salió por el WhatsApp del local al que va ese cliente.
  const actividad = (local: LocalId): Pick<DatosLocal, "contactos" | "chats"> => ({
    contactos: recordados
      .filter((r) => r.local === local)
      .map((r): Contacto => ({ clienteId: r.cliente.id, tipo: "recordatorio", hora: r.hora })),
    chats: Object.fromEntries(
      enOrden.flatMap((r, k) =>
        r.local !== local
          ? []
          : [[
              r.cliente.id,
              [{
                id: `m-${enOrden.length - k}`,
                de: "bot" as const,
                texto: recordatorio(r.cliente, SEGUIMIENTO_INICIAL.textoRecordatorio, r.dias, r.cliente.autos[0], NEGOCIO),
                hora: r.hora,
              }],
            ]],
      ),
    ),
  });
  const locales = Object.fromEntries(LOCALES.map((local) => [local, { ...localInicial(), ...actividad(local) }])) as Record<LocalId, DatosLocal>;

  const estado: Estado = {
    negocio: NEGOCIO,
    ahora: hoy + HORA_INICIO * MINUTO,
    secuencia: 0,
    clientes,
    lavados: [...viejos, ...crearHistoria(hoy, clientes), ...crearJornada(hoy, clientes)],
    gastos: [...gastosDeHistoria(hoy), ...gastosDe(hoy)],
    arqueos: [],
    chatDueno: [],
    locales,
  };
  // Los avisos que ya esperan al equipo salen del mismo cálculo que los que aparecen al adelantar el reloj.
  const avisosDe = (local: LocalId): Aviso[] =>
    PARA_RECONTACTAR.filter((i) => localDe(i) === local).flatMap((i) => {
      const s = seguimientoDe(estado, local, clientes[i].id);
      return s ? [{ id: `as${i}`, clienteId: s.cliente.id, tipo: "recontactar" as const, texto: textoDelAviso("recontactar", s), hora: a(0, 9 * 60), resuelto: false }] : [];
    });
  const reservas = reservasDeHoy(hoy, estado.lavados);
  return {
    ...estado,
    locales: { 1: { ...locales[1], avisos: [...avisosDe(1), ...reservas[1]] }, 2: { ...locales[2], avisos: [...avisosDe(2), ...reservas[2]] } },
  };
}

/** Los ajustes de arranque, iguales en los dos locales, y sin actividad. Cada local después los cambia por su lado. */
const localInicial = (): DatosLocal => ({
  catalogo: CATALOGO_INICIAL,
  avisoListo: AVISO_LISTO_ORIGINAL,
  diasCera: DIAS_CERA,
  agenda: AGENDA_INICIAL,
  seguimiento: SEGUIMIENTO_INICIAL,
  promos: [],
  contactos: [],
  chats: {},
  avisos: [],
  pendientes: {},
  clienteActivo: null,
});
