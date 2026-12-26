import { useState } from "react";
import type { Estado, Gasto, LocalId, Rol } from "@/lib/tipos";
import { BarraCaja } from "./BarraCaja";
import { BotonGasto, CabeceraCaja, CifrasCaja } from "./CabeceraCaja";
import type { Hacer } from "./tipos-app";
import { FormularioGasto } from "./FormularioGasto";
import { HojaCarga } from "./HojaCarga";
import { HojaImpresion } from "./HojaImpresion";
import { MovimientosDeHoy } from "./MovimientosDeHoy";
import { useEsEscritorio } from "./usarEscritorio";

type Hoja = { abierta: false } | { abierta: true; editando: Gasto | null };

/**
 * La caja del local en una pantalla (S23, `design/caja/05-panel-caja-abajo.html`):
 * las cuatro cifras, «Movimientos de hoy» (lo que falta cobrar arriba, después
 * cobros y gastos juntos) y el efectivo en caja en una barra abajo que se abre
 * para contar. «Cargar gasto» y «Editar» abren la hoja al costado. En la
 * computadora entra todo sin bajar; en el celular baja la página y la barra de
 * la caja queda pegada abajo, con «Cargar gasto». Los dos locales: Finanzas.
 */
export function PantallaCaja({ estado, local, rol, hacer }: { estado: Estado; local: LocalId; rol: Rol; hacer: Hacer }) {
  const escritorio = useEsEscritorio();
  const [hoja, setHoja] = useState<Hoja>({ abierta: false });
  const [cajaAbierta, setCajaAbierta] = useState(false);
  const cargar = () => setHoja({ abierta: true, editando: null });
  const editar = (g: Gasto) => setHoja({ abierta: true, editando: g });
  const cerrar = () => setHoja({ abierta: false });
  const editando = hoja.abierta ? hoja.editando : null;

  const movimientos = <MovimientosDeHoy estado={estado} local={local} rol={rol} hacer={hacer} editar={editar} escritorio={escritorio} />;
  const barra = <BarraCaja estado={estado} local={local} hacer={hacer} abierta={cajaAbierta} alternar={setCajaAbierta} />;

  return (
    <div className="mx-auto flex max-w-[90rem] flex-col gap-3 max-lg:min-h-full lg:h-full">
      <CabeceraCaja estado={estado} local={local} abrir={escritorio ? cargar : undefined} />
      <CifrasCaja estado={estado} local={local} />
      {escritorio ? (
        <>
          {movimientos}
          {barra}
        </>
      ) : (
        <>
          {/* Aire al final: el último movimiento no queda pegado a la barra (QA 23/12, S9). */}
          <div className="pb-3">{movimientos}</div>
          <div className="sticky -bottom-5 -mx-4 mt-auto -mb-5 grid shrink-0 gap-2 border-t border-borde bg-fondo px-3 py-2">
            {barra}
            {cajaAbierta ? null : <BotonGasto abrir={cargar} ancho />}
          </div>
        </>
      )}
      <HojaImpresion estado={estado} local={local} />
      <HojaCarga
        abierta={hoja.abierta}
        cerrar={cerrar}
        primerCampo="#campo-concepto"
        titulo={editando ? "Corregir gasto" : "Cargar gasto"}
        cerrarTexto="Cerrar"
      >
        <FormularioGasto key={editando?.id ?? "nuevo"} estado={estado} local={local} rol={rol} hacer={hacer} editando={editando} alTerminar={cerrar} />
      </HojaCarga>
    </div>
  );
}
