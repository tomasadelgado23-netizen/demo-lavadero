import { useState } from "react";
import { cajaDelLocal, esSueldo } from "@/lib/consultas";
import type { Estado, Gasto, LocalId, Rol, Sueldo } from "@/lib/tipos";
import { CabeceraCaja, CobradoPorMedio, EfectivoEnCaja } from "./CabeceraCaja";
import { ContarCaja } from "./ContarCaja";
import { FormularioGasto } from "./FormularioGasto";
import { FormularioSueldo } from "./FormularioSueldo";
import { HojaCarga } from "./HojaCarga";
import { HojaImpresion } from "./HojaImpresion";
import { MovimientosDeHoy } from "./MovimientosDeHoy";
import type { Hacer } from "./tipos-app";

type Hoja = { que: "gasto"; editando: Gasto | null } | { que: "sueldo"; editando: Sueldo | null } | { que: "contar"; titulo: string } | { que: "cobrado" };

const PRIMER_CAMPO: Record<Hoja["que"], string> = { gasto: "#campo-concepto", sueldo: "#campo-empleado", contar: "#campo-contado", cobrado: "#campo-concepto" };
function tituloDe(h: Hoja): string {
  if (h.que === "contar") return h.titulo;
  if (h.que === "cobrado") return "Cobrado hoy";
  if (h.que === "sueldo") return h.editando ? "Editar sueldo" : "Pagar sueldo";
  return h.editando ? "Editar gasto" : "Cargar gasto";
}

/**
 * La caja del local (S9, `design/menos-es-mas/06-caja.html`): el efectivo en caja,
 * lo que falta cobrar y los movimientos de hoy. Contar y cargar o editar un gasto
 * o un sueldo usan la misma hoja al costado. Los dos locales juntos, en Finanzas.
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
      <CabeceraCaja cargarGasto={() => abrir({ que: "gasto", editando: null })} pagarSueldo={() => abrir({ que: "sueldo", editando: null })} />
      <EfectivoEnCaja estado={estado} local={local} contar={contar} verCobrado={() => abrir({ que: "cobrado" })} />
      <MovimientosDeHoy estado={estado} local={local} rol={rol} hacer={hacer} editar={(g) => abrir(esSueldo(g) ? { que: "sueldo", editando: g } : { que: "gasto", editando: g })} />
      <HojaImpresion estado={estado} local={local} />
      <HojaCarga
        abierta={abierta}
        cerrar={cerrar}
        primerCampo={PRIMER_CAMPO[hoja.que]}
        titulo={tituloDe(hoja)}
        cerrarTexto="Cerrar"
      >
        {hoja.que === "contar" ? (
          <ContarCaja estado={estado} local={local} hacer={hacer} alTerminar={cerrar} />
        ) : hoja.que === "cobrado" ? (
          <CobradoPorMedio estado={estado} local={local} />
        ) : hoja.que === "sueldo" ? (
          <FormularioSueldo key={hoja.editando?.id ?? "nuevo-sueldo"} estado={estado} local={local} hacer={hacer} editando={hoja.editando} alTerminar={cerrar} />
        ) : (
          <FormularioGasto key={hoja.editando?.id ?? "nuevo"} estado={estado} local={local} rol={rol} hacer={hacer} editando={hoja.editando} alTerminar={cerrar} />
        )}
      </HojaCarga>
    </div>
  );
}
