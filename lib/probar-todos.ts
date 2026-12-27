import { probar, type Pedido } from "./comandos";
import type { Estado } from "./tipos";

/** El error de cada campo, por su nombre. */
export type Errores = Partial<Record<string, string>>;

/** Un formulario que manda varios pedidos los prueba todos antes: si uno no vale, no se manda ninguno. `null`: valen todos. */
export function erroresDe(e: Estado, pedidos: readonly Pedido[]): Errores | null {
  const errores = pedidos.reduce<Errores>((juntos, p) => {
    const r = probar(e, p);
    return r.ok ? juntos : { ...juntos, ...r.errores };
  }, {});
  return Object.keys(errores).length > 0 ? errores : null;
}
