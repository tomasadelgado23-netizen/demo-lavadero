import { pedir, probar } from "@/lib/comandos";
import { descuentoDeLaCarga } from "@/lib/consultas";
import { SERVICIO_DETAILING, avisoDetailingLleno } from "@/lib/detailing";
import { haceCuanto } from "@/lib/formato";
import { nombreLocal } from "@/lib/negocio";
import { normalizarPatente } from "@/lib/patente";
import { NO_HAY_LUGAR, avisoSinLugar } from "@/lib/lugares";
import type { Estado, LocalId } from "@/lib/tipos";
import type { Hacer } from "./tipos-app";
import { CampoNombre } from "./CampoNombre";
import { CampoPatente } from "./CampoPatente";
import { CampoTelefono } from "./CampoTelefono";
import { CamposModeloYSalida, DatosOpcionalesAuto } from "./DatosOpcionalesAuto";
import { ElegirServicio, TotalTrabajo } from "./ElegirTrabajo";
import type { BorradorAuto } from "./usarBorradorAuto";

/**
 * La carga del auto, dentro de la hoja «Entra un auto»: los campos se desplazan y
 * abajo quedan siempre a la vista el total y «Cargar». `alCargar` corre después
 * de cargar y dice si quedó esperando (S13).
 */
export function FormularioAuto(props: { estado: Estado; hacer: Hacer; local: LocalId; borrador: BorradorAuto; alCargar: (esperando: boolean) => void }) {
  const { estado, hacer, local, borrador: b, alCargar } = props;
  // Los precios y las promos son los del local donde se carga.
  const { catalogo } = estado.locales[local];
  // Con todos los lugares ocupados se carga igual, pero queda esperando (S13). El detailing mira su cupo (S3).
  const detailing = b.servicio === SERVICIO_DETAILING;
  const sinLugar = detailing ? avisoDetailingLleno(estado, local) : avisoSinLugar(estado, local);

  const enviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const { patente, telefono, servicio, extras, nota, nombre, modelo, salida } = b;
    const pedido = pedir("cargarAuto", { patente, telefono, servicio, local, extras, nota, nombre, modelo, salida });
    const resultado = probar(estado, pedido);
    if (!resultado.ok) {
      b.setErrores(resultado.errores);
      const primero = (["patente", "telefono", "nombre", "modelo", "salida", "servicio", "extras"] as const).find((c) => resultado.errores[c]);
      if (primero === "servicio") document.querySelector<HTMLInputElement>('input[name="servicio"]')?.focus();
      else if (primero === "extras") document.querySelector<HTMLInputElement>('input[name="adicionales"]')?.focus();
      else document.getElementById(`campo-${primero}`)?.focus();
      return;
    }
    const donde = detailing ? `Detailing de ${nombreLocal(estado, local)}` : nombreLocal(estado, local);
    const espera = detailing ? " Detailing lleno: queda esperando en Detailing." : ` ${NO_HAY_LUGAR}`;
    hacer(pedido, { texto: `${normalizarPatente(patente)} cargado en ${donde}.${resultado.esperando ? espera : ""}` });
    b.vaciar();
    // El detailing que espera lo hace en su pestaña, no en «Esperando» del Mostrador.
    alCargar(resultado.esperando && !detailing);
  };

  return (
    <form onSubmit={enviar} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="@container sin-barra min-h-0 flex-1 overflow-y-auto px-5 pb-2 max-lg:px-4">
        <div className="grid @sm:grid-cols-2 @sm:gap-x-4">
          <CampoPatente
            patente={b.patente}
            escribirPatente={b.escribirPatente}
            error={b.errores.patente}
            ayuda={b.conocido && b.ultimo?.listo ? `Ya es cliente. Último lavado ${haceCuanto(b.ultimo.listo, estado.ahora)}, en ${nombreLocal(estado, b.ultimo.local)}.` : null}
          />
          <CampoTelefono
            telefono={b.telefono}
            setTelefono={b.escribirTelefono}
            error={b.errores.telefono}
            porTelefono={b.porTelefono}
            patente={b.patente}
            escribirPatente={b.escribirPatente}
          />
          <div className="@sm:col-span-2">
            <CampoNombre nombre={b.nombre} setNombre={b.escribirNombre} guardado={b.guardado} error={b.errores.nombre} />
          </div>
        </div>

        <CamposModeloYSalida
          modelo={b.modelo}
          setModelo={b.setModelo}
          salida={b.salida}
          setSalida={b.setSalida}
          errorModelo={b.errores.modelo}
          errorSalida={b.errores.salida}
        />

        <ElegirServicio catalogo={catalogo} servicio={b.servicio} error={b.errores.servicio} onServicio={b.setServicio} />
        {detailing ? (
          <p className="mt-2 rounded-lg bg-hundido px-3 py-2 text-sm text-tinta-suave">
            Va a la pestaña Detailing: tiene su propio cupo y puede quedarse varios días.
          </p>
        ) : null}

        <DatosOpcionalesAuto
          catalogo={catalogo}
          extras={b.extras}
          setExtras={b.setExtras}
          errorExtras={b.errores.extras}
          nota={b.nota}
          setNota={b.setNota}
          masAbierto={b.masAbierto}
          setMasAbierto={b.setMasAbierto}
        />
      </div>

      <div className="grid gap-y-2 border-t border-borde px-5 pt-3 pb-4 max-lg:px-4 max-lg:pb-3">
        <p role="status" className="text-sm text-tinta-suave empty:hidden">{sinLugar}</p>
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <TotalTrabajo catalogo={catalogo} servicio={b.servicio} extras={b.extras} descuento={descuentoDeLaCarga(estado, local, b.patente, b.telefono || b.conocido?.telefono || "")} />
          </div>
          <button type="submit" className="boton boton-fuerte shrink-0 text-lg whitespace-nowrap lg:px-8">Cargar en {nombreLocal(estado, local)}</button>
        </div>
        <p className="text-xs text-tinta-tenue max-lg:hidden">Esc o ✕ cierra sin borrar lo escrito.</p>
      </div>
    </form>
  );
}
