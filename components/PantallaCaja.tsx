import { useState } from "react";
import { cajaDelLocal } from "@/lib/consultas";
import type { Estado, Gasto, LocalId, Rol } from "@/lib/tipos";
import { CabeceraCaja, CobradoPorMedio, EfectivoEnCaja } from "./CabeceraCaja";
import { ContarCaja } from "./ContarCaja";
import { FormularioGasto } from "./FormularioGasto";
import { HojaCarga } from "./HojaCarga";
import { HojaImpresion } from "./HojaImpresion";
import { MovimientosDeHoy } from "./MovimientosDeHoy";
import type { Hacer } from "./tipos-app";

type Hoja = { que: "gasto"; editando: Gasto | null } | { que: "contar"; titulo: string } | { que: "cobrado" };

/**
 * La caja del local (S9, `design/menos-es-mas/06-caja.html`): el efectivo en caja,
 * lo que falta cobrar y los movimientos de hoy. Contar y cargar o editar un gasto
 * usan la misma hoja al costado. Los dos locales juntos, en Finanzas.
 */
export function PantallaCaja({ estado, local, rol, hacer }: { estado: Estado; local: LocalId; rol: Rol; hacer: Hacer }) {
  const [abierta, setAbierta] = useState(false);
  const [hoja, setHoja] = useState<Hoja>({ que: "gasto", editando: null });
  const abrir = (h: Hoja) => {
    setHoja(h);
    setAbierta(true);
  };
  const cerrar = () => setAbierta(false);
  const contar = () => {
    const { arqueo } = cajaDelLocal(estado, local);
    abrir({ que: "contar", titulo: arqueo && !arqueo.cambioDespues ? "Conteo de la caja" : "Contar la caja" });
  };

  return (
    <div className="mx-auto grid max-w-[90rem] grid-cols-[minmax(0,1fr)] gap-6">
      <CabeceraCaja cargarGasto={() => abrir({ que: "gasto", editando: null })} />
      <EfectivoEnCaja estado={estado} local={local} contar={contar} verCobrado={() => abrir({ que: "cobrado" })} />
      <MovimientosDeHoy estado={estado} local={local} rol={rol} hacer={hacer} editar={(g) => abrir({ que: "gasto", editando: g })} />
      <HojaImpresion estado={estado} local={local} />
      <HojaCarga
        abierta={abierta}
        cerrar={cerrar}
        primerCampo={hoja.que === "contar" ? "#campo-contado" : "#campo-concepto"}
        titulo={hoja.que === "contar" ? hoja.titulo : hoja.que === "cobrado" ? "Cobrado hoy" : hoja.editando ? "Editar gasto" : "Cargar gasto"}
        cerrarTexto="Cerrar"
      >
        {hoja.que === "contar" ? (
          <ContarCaja estado={estado} local={local} hacer={hacer} alTerminar={cerrar} />
        ) : hoja.que === "cobrado" ? (
          <CobradoPorMedio estado={estado} local={local} />
        ) : (
          <FormularioGasto key={hoja.editando?.id ?? "nuevo"} estado={estado} local={local} rol={rol} hacer={hacer} editando={hoja.editando} alTerminar={cerrar} />
        )}
      </HojaCarga>
    </div>
  );
}
