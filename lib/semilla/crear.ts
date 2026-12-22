import { DIA, MINUTO } from "../formato";
import { AVISO_LISTO_ORIGINAL, CATALOGO_INICIAL, DIAS_CERA, HORARIO_INICIAL, LOCALES, LUGARES_INICIAL, NEGOCIO, SEGUIMIENTO_INICIAL, precioCon } from "../negocio";
import { PREFIJO_EJEMPLO } from "../telefono";
import { seguimientoDe, textoDelAviso } from "../seguimiento";
import type { Aviso, Cliente, DatosLocal, Estado, Lavado, LocalId } from "../tipos";
import { crearActividad, horaDelRecordatorio } from "./chats";
import { CON_DOS_AUTOS, EN_DETAILING, NO_HABITUALES, NOMBRES, NOTAS, PARA_RECONTACTAR, PREMIUM_POR_VENCER, cuentaDe, localDe, modeloDe } from "./datos";
import { crearAzar, elegirMedio, elegirServicio } from "./azar";
import { HORA_INICIO, crearJornada } from "./jornada";
import { crearHistoria, gastosDe, gastosDeHistoria } from "./historia";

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
      const medio = elegirMedio(azar());
      return {
        id: `v${i}-${k}`,
        clienteId: clientes[i].id,
        patente: clientes[i].autos[0],
        local: localDe(i),
        servicio,
        extras: [],
        importe: precioCon(CATALOGO_INICIAL, servicio, [], null),
        entro,
        modelo: modeloDe(clientes[i].autos[0]),
        // Secar es obligatorio (reunión en Alvear): pasó por secado antes de quedar listo.
        secado: entro + 30 * MINUTO,
        listo: entro + 60 * MINUTO,
        cobro: medio === "transferencia" ? { medio, hora: entro + 60 * MINUTO, cuenta: cuentaDe(i + k) } : { medio, hora: entro + 60 * MINUTO },
      } satisfies Lavado;
    }),
  );

  // Lo que ya pasó en el seguimiento: los recordatorios que salieron y los avisos que esperan al equipo.
  const recordados = NO_HABITUALES.flatMap(({ visitas, recordado }, i) => {
    if (recordado === undefined) return [];
    const anterior = visitas.find((d) => d > recordado) ?? recordado;
    return [{ cliente: clientes[i], local: localDe(i), hora: hoy - recordado * DIA + horaDelRecordatorio(i), dias: anterior - recordado }];
  });
  const ahora = hoy + HORA_INICIO * MINUTO;
  const detailing = autoEnDetailing(hoy, clientes);
  const lavados = [...viejos, ...crearHistoria(hoy, clientes), ...crearJornada(hoy, clientes), detailing];
  const conDetailing = clientes.map((c) => (c.id === detailing.clienteId ? { ...c, autos: [...c.autos, detailing.patente] } : c));
  // Cada mensaje salió por el WhatsApp del local al que va ese cliente, a su hora (S9).
  const actividad = crearActividad(hoy, ahora, conDetailing, lavados, recordados);
  const locales = Object.fromEntries(
    LOCALES.map((local) => [local, { ...localInicial(), chats: actividad[local].chats, contactos: actividad[local].contactos }]),
  ) as Record<LocalId, DatosLocal>;

  const estado: Estado = {
    negocio: NEGOCIO,
    ahora,
    secuencia: 0,
    clientes: conDetailing,
    lavados,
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
  const avisos = (local: LocalId) => [...avisosDe(local), ...actividad[local].avisos];
  return {
    ...estado,
    locales: { 1: { ...locales[1], avisos: avisos(1) }, 2: { ...locales[2], avisos: avisos(2) } },
  };
}

/** El auto que está en detailing: entró hace dos días a las 10 y sigue adentro (S3). */
function autoEnDetailing(hoy: number, clientes: Cliente[]): Lavado {
  const { cliente, patente, dias } = EN_DETAILING;
  return {
    id: "det-0",
    clienteId: clientes[cliente].id,
    patente,
    local: 1,
    servicio: "detailing",
    extras: [],
    importe: precioCon(CATALOGO_INICIAL, "detailing", [], null),
    entro: hoy - dias * DIA + 10 * 60 * MINUTO,
    modelo: modeloDe(patente),
    detailing: true,
    listo: null,
    cobro: null,
  };
}

/** Los ajustes de arranque, iguales en los dos locales, y sin actividad. Cada local después los cambia por su lado. */
const localInicial = (): DatosLocal => ({
  catalogo: CATALOGO_INICIAL,
  avisoListo: AVISO_LISTO_ORIGINAL,
  diasCera: DIAS_CERA,
  horario: HORARIO_INICIAL,
  lugares: LUGARES_INICIAL,
  seguimiento: SEGUIMIENTO_INICIAL,
  promos: [],
  contactos: [],
  chats: {},
  avisos: [],
});
