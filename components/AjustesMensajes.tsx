import { MAX_NEGOCIO } from "@/lib/acciones";
import type { Pedido } from "@/lib/comandos";
import { autoListo } from "@/lib/mensajes";
import { AVISO_LISTO_ORIGINAL, nombreLocal, precioCon, serviciosOfrecidos } from "@/lib/negocio";
import type { Errores } from "@/lib/probar-todos";
import type { Cliente, Estado, Lavado, LocalId } from "@/lib/tipos";
import { Campo, useCampos } from "./AjustesCampos";
import { Burbuja } from "./Burbuja";
import { Error } from "./ErrorDeCampo";

const MARCAS = ["{saludo}", "{patente}", "{local}", "{negocio}", "{trabajo}", "{precio}"];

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
  const { valores, errores, setErrores, escribir, vaciar, cambio } = useCampos({ negocio: estado.negocio, aviso: avisoListo, dias: String(diasCera) });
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
    escribir("aviso")(AVISO_LISTO_ORIGINAL);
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
          titulo="El de los dos locales. Se ve en los mensajes, con {negocio}"
        />
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <div>
          <label htmlFor="aviso-listo" className="mb-1.5 block">Aviso de auto listo</label>
          <textarea
            id="aviso-listo"
            value={valores.aviso}
            onChange={(ev) => escribir("aviso")(ev.target.value)}
            rows={6}
            maxLength={600}
            aria-invalid={Boolean(errores.aviso)}
            aria-describedby="aviso-listo-marcas aviso-listo-error"
            className="campo block h-auto py-2 leading-snug"
          />
          <Error id="aviso-listo-error" texto={errores.aviso} />
          <p id="aviso-listo-marcas" className="mt-1.5 font-mono text-sm text-tinta-suave" title="Se completan solas con cada auto. {patente} no se puede sacar">
            {MARCAS.join(" ")}
          </p>
          {avisoListo !== AVISO_LISTO_ORIGINAL ? (
            <button type="button" onClick={volverAlOriginal} className="boton -ml-4.5 text-tinta-suave hover:text-tinta">
              Volver al original
            </button>
          ) : null}
        </div>
        <div>
          <p className="mb-1.5">Así le llega</p>
          <div className="rounded-lg bg-chat p-3">
            <Burbuja texto={autoListo(cliente, lavado, valores.aviso.trim() || " ", estado.locales[local].catalogo, valores.negocio.trim(), nombreLocal(estado, local))} />
          </div>
        </div>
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
