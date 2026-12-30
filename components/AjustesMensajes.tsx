import { MAX_NEGOCIO } from "@/lib/acciones";
import type { Pedido } from "@/lib/comandos";
import { datosDeAutoListo } from "@/lib/mensajes";
import { AVISO_LISTO_ORIGINAL, nombreLocal, precioCon, serviciosOfrecidos } from "@/lib/negocio";
import type { Errores } from "@/lib/probar-todos";
import type { Cliente, Estado, Lavado, LocalId } from "@/lib/tipos";
import { Campo, useCampos } from "./AjustesCampos";
import { EditorAviso } from "./EditorAviso";

/** Un auto inventado, en ese local, para mostrar cómo queda el aviso mientras el dueño lo escribe. */
const ejemplo = (e: Estado, local: LocalId): { cliente: Cliente; lavado: Lavado } => {
  const { catalogo } = e.locales[local];
  // El premium si se ofrece; si no, el primero que se ofrezca.
  const ofrecidos = serviciosOfrecidos(catalogo);
  const servicio = (ofrecidos.find((s) => s.id === "premium") ?? ofrecidos[0])?.id ?? "premium";
  return {
    cliente: { id: "ejemplo", autos: ["AB123CD"], telefono: "", nombre: "Juan", habitual: false, sinPromos: false, descuento: null, promoEn: null, nota: null },
    lavado: {
      id: "ejemplo", clienteId: "ejemplo", patente: "AB123CD", servicio, extras: [], local,
      importe: precioCon(catalogo, servicio, [], null), entro: e.ahora, listo: e.ahora, cobro: null,
    },
  };
};

/** Dónde se corrige cada error. */
const CAMPO_DEL_ERROR: Record<string, string> = { negocio: "nombre-negocio", aviso: "aviso-listo", dias: "dias-cera" };

/** Ajustes → Mensajes: el nombre del negocio (uno para los dos locales), el aviso de auto listo del local y a los cuántos días vence la cera del premium. */
export function AjustesMensajes({ estado, local, aplicar }: { estado: Estado; local: LocalId; aplicar: (pedidos: Pedido[], texto: string) => Errores | null }) {
  const { avisoListo, diasCera } = estado.locales[local];
  const { valores, errores, setErrores, escribir, olvidar, vaciar, cambio } = useCampos({ negocio: estado.negocio, aviso: avisoListo, dias: String(diasCera) });
  const { cliente, lavado } = ejemplo(estado, local);
  const hayCambios = cambio("negocio", "aviso", "dias");

  const guardar = (evento: React.FormEvent) => {
    evento.preventDefault();
    if (!hayCambios) return;
    const pedidos: Pedido[] = [];
    if (cambio("negocio")) pedidos.push({ tipo: "editarNegocio", datos: { texto: valores.negocio } });
    if (cambio("aviso")) pedidos.push({ tipo: "editarAvisoListo", datos: { local, texto: valores.aviso } });
    if (cambio("dias")) pedidos.push({ tipo: "editarDiasCera", datos: { local, texto: valores.dias } });
    const mal = aplicar(pedidos, "Mensajes guardados.");
    if (mal === null) return vaciar();
    setErrores(mal);
    const primero = Object.keys(CAMPO_DEL_ERROR).find((k) => mal[k]);
    if (primero) document.getElementById(CAMPO_DEL_ERROR[primero])?.focus();
  };
  const volverAlOriginal = () => {
    olvidar("aviso");
    setErrores({ ...errores, aviso: undefined });
    aplicar([{ tipo: "editarAvisoListo", datos: { local, texto: AVISO_LISTO_ORIGINAL } }], "Aviso de auto listo: volvió al original.");
  };

  return (
    <form onSubmit={guardar} noValidate aria-label="Mensajes" className="grid gap-6">
      <div className="sm:max-w-sm">
        <Campo
          id="nombre-negocio"
          rotulo="Nombre del negocio"
          valor={valores.negocio}
          alCambiar={escribir("negocio")}
          error={errores.negocio}
          max={MAX_NEGOCIO}
          titulo="El de los dos locales. Se ve en los mensajes"
        />
      </div>
      <div>
        <EditorAviso
          id="aviso-listo"
          rotulo="Aviso de auto listo"
          valor={valores.aviso}
          datos={datosDeAutoListo(cliente, lavado, estado.locales[local].catalogo, valores.negocio.trim(), nombreLocal(estado, local))}
          alCambiar={(v) => {
            escribir("aviso")(v);
            // El error era de lo de antes: si lo de ahora también está mal, lo dice al guardar.
            if (errores.aviso) setErrores({ ...errores, aviso: undefined });
          }}
          max={600}
          error={errores.aviso}
        />
        {avisoListo !== AVISO_LISTO_ORIGINAL ? (
          <button type="button" onClick={volverAlOriginal} className="boton -ml-4.5 text-tinta-suave hover:text-tinta">
            Volver al original
          </button>
        ) : null}
      </div>
      <div className="w-56">
        <Campo
          id="dias-cera"
          rotulo="Días que dura la cera"
          valor={valores.dias}
          alCambiar={escribir("dias")}
          error={errores.dias}
          max={3}
          numerico
          titulo="Pasados estos días del premium, aparece en Avisos para ofrecerle otro"
        />
      </div>
      <button type="submit" disabled={!hayCambios} className="boton boton-fuerte justify-self-start disabled:opacity-40">
        Guardar cambios
      </button>
    </form>
  );
}
