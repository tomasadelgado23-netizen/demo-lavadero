import { DIAS_CERA, HORARIO_INICIAL, LUGARES_INICIAL, SEGUIMIENTO_INICIAL } from "./negocio";
import { veTodo } from "./acceso";
import type { DatosLocal, Estado, LocalId, Rol } from "./tipos";

/**
 * El lugar del otro local en lo que recibe un encargado: el tipo pide los dos,
 * pero no lleva nada de ese local (solo los valores de arranque).
 */
const localVacio = (): DatosLocal => ({
  catalogo: { servicios: [], extras: [] },
  avisoListo: "",
  diasCera: DIAS_CERA,
  seguimiento: SEGUIMIENTO_INICIAL,
  horario: HORARIO_INICIAL,
  lugares: LUGARES_INICIAL,
  promos: [],
  contactos: [],
  chats: {},
  avisos: [],
});

function sinClaves(e: Estado): Estado {
  if (!Object.hasOwn(e, "claves")) return e;
  const copia: Estado & { claves?: unknown } = { ...e };
  delete copia.claves;
  return copia;
}

/**
 * Lo que el servidor le manda a cada rol (S3, D2). El dueño y el desarrollador, todo. El
 * encargado, su local (lavados, gastos con los sueldos, arqueos y sus `DatosLocal`) y los
 * clientes, que son de los dos; nunca el chat del dueño ni nada
 * del otro local (tampoco los gastos conjuntos).
 */
export function proyeccion(estado: Estado, rol: Rol): Estado {
  // Las claves de la demo nunca se usaron en producción, pero si alguna quedó guardada no viaja.
  const e = sinClaves(estado);
  if (veTodo(rol)) return e;
  const suyo = (local: unknown) => local === rol;
  const locales = { 1: localVacio(), 2: localVacio(), [rol]: e.locales[rol] } as Record<LocalId, DatosLocal>;
  return {
    ...e,
    // Las acciones que el servidor no pudo volver a aplicar son cosa del dueño (en JSON, la clave ni viaja).
    fallidas: undefined,
    lavados: e.lavados.filter((l) => suyo(l.local)),
    ...(e.anulados ? { anulados: e.anulados.filter((l) => suyo(l.local)) } : {}),
    gastos: e.gastos.filter((g) => suyo(g.local)),
    arqueos: e.arqueos.filter((a) => suyo(a.local)),
    chatDueno: [],
    locales,
  };
}
