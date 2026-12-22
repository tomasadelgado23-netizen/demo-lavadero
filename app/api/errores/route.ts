import { atenderErrorCliente } from "@/lib/servidor/errores";
import { contextoDelPedido } from "@/lib/servidor/sesion";

/** Lo que se rompió en la pantalla de un equipo. La lógica está en `lib/servidor/errores.ts`. */
export async function POST(request: Request) {
  return atenderErrorCliente(await contextoDelPedido(request), request);
}
