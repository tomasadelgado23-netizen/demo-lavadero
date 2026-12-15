import { useState } from "react";
import { cierreDelDia, resumenDelDia } from "@/lib/consultas";
import { finanzas, type Finanzas, type LocalOAmbos, type Periodo } from "@/lib/finanzas";
import { paraRecontactar as lineaRecontactar, reporte } from "@/lib/mensajes";
import { paraRecontactar, paraRecontactarEnTotal, resultadoDelMes, type Resultado } from "@/lib/seguimiento";
import { enlaceParaElegir } from "@/lib/telefono";
import { diaCorto, hora, pesos } from "@/lib/formato";
import { CATEGORIAS, CATEGORIAS_EN_ORDEN, LOCALES, nombreLocal, nombreMedio } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { Burbuja } from "./Burbuja";
import { Opciones } from "./Opciones";

const TARJETA = "rounded-2xl bg-superficie px-5 py-4 ring-1 ring-borde ring-inset sm:px-6 sm:py-5 bajita:py-4";
const CIFRA = "font-mono text-[1.5rem] leading-9 font-medium tabular-nums sm:text-[2rem] sm:leading-11";

const LOCALES_Y_AMBOS: { valor: LocalOAmbos; texto: string }[] = [
  { valor: "ambos", texto: "Los dos" },
  ...LOCALES.map((l) => ({ valor: l, texto: nombreLocal(l) })),
];
const PERIODOS: { valor: Periodo; texto: string }[] = [
  { valor: "hoy", texto: "Hoy" },
  { valor: "semana", texto: "Semana" },
  { valor: "mes", texto: "Mes" },
];

/** Lo que gana el lavadero: lo cobrado menos los gastos cargados, por local y por período. */
export function PantallaFinanzas({ estado, local: delLocal }: { estado: Estado; local: LocalId }) {
  // «Los dos» solo está acá (S32); arranca en el local en el que se trabaja.
  const [local, setLocal] = useState<LocalOAmbos>(delLocal);
  const [periodo, setPeriodo] = useState<Periodo>("semana");
  const f = finanzas(estado, local, periodo);
  const desde = periodo === "hoy" ? "Hoy" : `Desde el ${diaCorto(f.desde)}`;
  const categorias = CATEGORIAS_EN_ORDEN.filter((c) => f.porCategoria[c] > 0);
  const filasGastos: [string, number][] = [
    ...categorias.map((c): [string, number] => [CATEGORIAS[c].nombre, f.porCategoria[c]]),
    ...(f.conjuntos.total > 0 ? [["Gastos conjuntos", f.conjuntos.total] as [string, number]] : []),
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[1.75rem] leading-tight font-normal">Finanzas</h2>
          <p className="mt-1 text-tinta-suave">
            {desde} hasta las <span className="font-mono tabular-nums">{hora(estado.ahora)}</span>
            {local === "ambos" ? ", los dos locales" : `, ${nombreLocal(local)}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Opciones nombre="finanzas-local" rotulo="Local" opciones={LOCALES_Y_AMBOS} valor={local} alCambiar={setLocal} />
          <Opciones nombre="finanzas-periodo" rotulo="Período" opciones={PERIODOS} valor={periodo} alCambiar={setPeriodo} />
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className={`${TARJETA} flex-[1.4_1_16rem]`}>
          <p className="text-sm text-tinta-suave">Ganancia</p>
          <p className={`${CIFRA} ${f.ganancia < 0 ? "text-error" : ""}`}>{pesos(f.ganancia)}</p>
          <p className="text-xs text-tinta-tenue">Después de los gastos cargados. No incluye sueldos ni alquiler.</p>
        </div>
        <div className={`${TARJETA} flex-[1_1_10rem]`}>
          <p className="text-sm text-tinta-suave">Ingresos</p>
          <p className={CIFRA}>{pesos(f.ingresos)}</p>
          <p className="font-mono text-xs text-tinta-tenue tabular-nums">
            {f.autos} autos cobrados{f.porCobrar > 0 ? `. Falta cobrar ${pesos(f.porCobrar)}` : ""}
          </p>
        </div>
        <div className={`${TARJETA} flex-[1_1_10rem]`}>
          <p className="text-sm text-tinta-suave">Gastos</p>
          <p className={CIFRA}>{pesos(f.gastos)}</p>
          <p className="text-xs text-tinta-tenue">
            En efectivo y por otros medios{f.conjuntos.total > 0 ? `. Con ${pesos(f.conjuntos.total)} de gastos conjuntos` : ""}
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Columna titulo="Ingresos por medio" total={f.ingresos} filas={f.porMedio.filter((m) => m.monto > 0).map((m) => [m.nombre, m.monto])} />
        <Columna titulo="Gastos por tipo" total={f.gastos} filas={filasGastos} />
      </div>

      {local === "ambos" ? <GastosConjuntos f={f} /> : null}
      {local === "ambos" ? <PorLocal estado={estado} periodo={periodo} /> : null}
      <Seguimiento estado={estado} local={local} />
      <ResumenDeLas21 estado={estado} />
    </div>
  );
}

function Columna({ titulo, total, filas }: { titulo: string; total: number; filas: [string, number][] }) {
  return (
    <section aria-label={titulo}>
      <h3 className="font-medium">{titulo}</h3>
      <dl className="mt-2 divide-y divide-borde border-y border-borde">
        {filas.length === 0 ? <p className="py-2.5 text-tinta-suave">Nada en este período.</p> : null}
        {filas.map(([nombre, monto]) => (
          <div key={nombre} className="flex justify-between gap-3 py-2.5">
            <dt className="text-tinta-suave">{nombre}</dt>
            <dd className="font-mono tabular-nums">{pesos(monto)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-3 py-2.5 font-medium">
          <dt>Total</dt>
          <dd className="font-mono tabular-nums">{pesos(total)}</dd>
        </div>
      </dl>
    </section>
  );
}

/** Si el seguimiento sirve: a cuántos hay que recontactar hoy y qué pasó con los del último mes. Cada local mide lo suyo. */
function Seguimiento({ estado, local }: { estado: Estado; local: LocalOAmbos }) {
  const locales = local === "ambos" ? LOCALES : [local];
  const hoy = locales.reduce((t, l) => t + paraRecontactar(estado, l), 0);
  const { recontactados, volvieron, facturado } = locales
    .map((l) => resultadoDelMes(estado, l))
    .reduce<Resultado>(
      (t, r) => ({ recontactados: t.recontactados + r.recontactados, volvieron: t.volvieron + r.volvieron, facturado: t.facturado + r.facturado }),
      { recontactados: 0, volvieron: 0, facturado: 0 },
    );
  return (
    <section aria-labelledby="seguimiento-finanzas">
      <h3 id="seguimiento-finanzas" className="font-medium">Clientes que no vuelven</h3>
      <ul className="mt-2 space-y-1">
        <li>{hoy === 0 ? "Hoy no hay clientes para recontactar." : lineaRecontactar(hoy)}</li>
        <li>
          {recontactados === 0
            ? "En los últimos 30 días no se recontactó a nadie."
            : `En los últimos 30 días, de ${recontactados} recontactados volvieron ${volvieron} y facturaron ${pesos(facturado)}.`}
        </li>
      </ul>
    </section>
  );
}

/**
 * El resumen que le llega al dueño a las 21, con los números de ahora. Sale de
 * la misma caja del día, así que da peso por peso lo mismo que Caja. Sin
 * piloto no hay WhatsApp conectado: se manda desde el WhatsApp propio.
 */
function ResumenDeLas21({ estado }: { estado: Estado }) {
  const texto = reporte(resumenDelDia(estado), estado.ahora, paraRecontactarEnTotal(estado), cierreDelDia(estado));
  return (
    <section aria-labelledby="resumen-21" className="pb-16 lg:pb-4">
      <h3 id="resumen-21" className="font-medium">Resumen de las 21</h3>
      <p className="mt-1 text-tinta-suave">Lo que te llega por WhatsApp al cerrar el día. Hasta ahora va así:</p>
      <div className="mt-3 grid items-start gap-4 md:grid-cols-[minmax(0,26rem)_auto]">
        <div className="rounded-lg bg-chat p-3">
          <Burbuja texto={texto} />
        </div>
        <a href={enlaceParaElegir(texto)} target="_blank" rel="noopener noreferrer" className="boton boton-secundario whitespace-nowrap">
          Mandármelo por WhatsApp
        </a>
      </div>
    </section>
  );
}

/**
 * El apartado de los gastos de los dos locales (S33): no se reparten, no salen de
 * ninguna caja y no están en las finanzas de cada local. Solo en «Los dos».
 */
function GastosConjuntos({ f }: { f: Finanzas }) {
  const { gastos, total } = f.conjuntos;
  return (
    <section aria-labelledby="gastos-conjuntos" className={TARJETA}>
      <h3 id="gastos-conjuntos" className="font-medium">Gastos conjuntos</h3>
      <p className="mt-1 text-sm text-tinta-suave">
        De los dos locales: no se reparten ni salen de la caja de ninguno. Ya están sumados en los gastos de arriba.
      </p>
      <dl className="mt-2 divide-y divide-borde border-y border-borde">
        {gastos.length === 0 ? <p className="py-2.5 text-tinta-suave">Nada en este período.</p> : null}
        {gastos.map((g) => (
          <div key={g.id} className="flex justify-between gap-3 py-2.5">
            <dt className="min-w-0">
              <span className="block truncate">{g.concepto}</span>
              <span className="block text-sm text-tinta-suave tabular-nums">
                {[diaCorto(g.hora), CATEGORIAS[g.categoria].nombre, nombreMedio(g.medio)].join(" · ")}
              </span>
            </dt>
            <dd className="shrink-0 font-mono tabular-nums">{pesos(g.monto)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-3 py-2.5 font-medium">
          <dt>Total</dt>
          <dd className="font-mono tabular-nums">{pesos(total)}</dd>
        </div>
      </dl>
    </section>
  );
}

/** Los dos locales lado a lado: cuál gana más. */
function PorLocal({ estado, periodo }: { estado: Estado; periodo: Periodo }) {
  return (
    <section aria-labelledby="por-local">
      <h3 id="por-local" className="font-medium">Por local</h3>
      <table className="mt-2 w-full border-y border-borde text-left text-sm sm:text-base [&_td]:pl-2">
        <thead className="text-sm text-tinta-suave">
          <tr>
            <th className="py-2 font-normal">Local</th>
            <th className="py-2 text-right font-normal">Ingresos</th>
            <th className="py-2 text-right font-normal">Gastos</th>
            <th className="py-2 text-right font-normal">Ganancia</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-borde border-t border-borde font-mono tabular-nums">
          {LOCALES.map((l) => {
            const f = finanzas(estado, l, periodo);
            return (
              <tr key={l}>
                <th scope="row" className="py-2.5 font-sans font-normal">{nombreLocal(l)}</th>
                <td className="py-2.5 text-right">{pesos(f.ingresos)}</td>
                <td className="py-2.5 text-right">{pesos(f.gastos)}</td>
                <td className={`py-2.5 text-right font-medium ${f.ganancia < 0 ? "text-error" : ""}`}>{pesos(f.ganancia)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
