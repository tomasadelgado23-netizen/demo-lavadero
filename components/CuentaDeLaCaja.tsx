import type { CierreLocal } from "@/lib/consultas";
import { hora, pesos } from "@/lib/formato";
import { nombreLocal } from "@/lib/negocio";

type Fila = { texto: string; monto: string; fuerte?: boolean; alerta?: boolean };

/**
 * La cuenta del efectivo de un local, de arriba abajo (S6): lo cobrado en
 * efectivo menos los gastos en efectivo es lo que tiene que haber en la caja, y
 * lo contado dice si sobra o falta. Lo pagado sin efectivo y lo que falta
 * cobrar van aparte: no entran ni salen de la caja.
 */
export function CuentaDeLaCaja({ caja, porCobrar }: { caja: CierreLocal; porCobrar: { autos: number; total: number } }) {
  const { arqueo } = caja;
  const filas: Fila[] = [
    { texto: "Efectivo cobrado", monto: pesos(caja.porMedio.efectivo) },
    { texto: "Gastos en efectivo", monto: caja.gastosEfectivo > 0 ? `− ${pesos(caja.gastosEfectivo)}` : pesos(0) },
    { texto: "Efectivo en caja", monto: pesos(caja.enCaja), fuerte: true },
    ...(arqueo
      ? [
          { texto: `Contado a las ${hora(arqueo.hora)}`, monto: pesos(arqueo.contado) },
          {
            texto: arqueo.diferencia === 0 ? "Coincide" : arqueo.diferencia < 0 ? "Faltan" : "Sobran",
            monto: pesos(Math.abs(arqueo.diferencia)),
            alerta: arqueo.diferencia !== 0,
          },
        ]
      : []),
  ];

  return (
    <section aria-labelledby="cierre">
      <h2 id="cierre" className="text-xl font-medium">Caja de {nombreLocal(caja.local)}</h2>
      <p className="mt-1 text-tinta-suave">El efectivo, sin el fondo para dar cambio</p>
      <table className="mt-3 w-full border-y border-borde">
        <tbody className="divide-y divide-borde">
          {filas.map((f) => (
            <tr key={f.texto} className={f.fuerte ? "font-medium" : f.alerta ? "font-medium text-error" : "text-tinta-suave"}>
              <th scope="row" className="py-2.5 text-left font-[inherit]">{f.texto}</th>
              <td className={`py-2.5 pl-4 text-right font-mono whitespace-nowrap tabular-nums ${f.fuerte ? "text-tinta" : ""}`}>{f.monto}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!arqueo ? (
        <p className={`mt-2 text-sm ${caja.faltaContar ? "font-medium text-error" : "text-tinta-suave"}`}>
          {caja.faltaContar
            ? `${nombreLocal(caja.local)} todavía no contó la caja.`
            : caja.porMedio.efectivo === 0 && caja.gastosEfectivo === 0
              ? "Hoy no se movió efectivo: no hay nada que contar."
              : "Todavía sin contar: se cuenta al cerrar, en «Contar la caja»."}
        </p>
      ) : arqueo.cambioDespues ? (
        <p className="mt-2 text-sm text-error">Se cobró o se gastó en efectivo después de contar. Volvé a contar.</p>
      ) : null}
      <dl className="mt-4 space-y-1.5 text-sm text-tinta-suave">
        {caja.sinEfectivo > 0 ? (
          <div className="flex justify-between gap-3">
            <dt>Pagado sin efectivo <span className="text-tinta-tenue">(no sale de la caja)</span></dt>
            <dd className="font-mono tabular-nums">{pesos(caja.sinEfectivo)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-3">
          <dt>
            Falta cobrar{porCobrar.autos > 0 ? ` (${porCobrar.autos} ${porCobrar.autos === 1 ? "auto" : "autos"})` : ""}{" "}
            <span className="text-tinta-tenue">(todavía no entró: no está en la caja)</span>
          </dt>
          <dd className="font-mono tabular-nums">{pesos(porCobrar.total)}</dd>
        </div>
      </dl>
    </section>
  );
}
