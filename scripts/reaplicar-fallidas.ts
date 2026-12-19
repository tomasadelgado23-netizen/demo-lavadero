import { parseArgs } from "node:util";

import { getDb } from "@/lib/servidor/db";
import { reaplicarFallidas, simularFallidas } from "@/lib/servidor/fallidas";

/**
 * Reaplica a mano las `fallidas` (acciones aceptadas que ya no se pudieron
 * volver a aplicar). El servidor nunca las aplica solas: la instantánea ya
 * tiene todo lo aceptado después, y aplicarlas encima podría pisarlo.
 *
 *   DATABASE_URL='<connection string de Neon>' npx tsx scripts/reaplicar-fallidas.ts [--simular] [id…]
 *   DATABASE_URL='<connection string de Neon>' npx tsx scripts/reaplicar-fallidas.ts --aplicar <id> [id…]
 *
 * `--simular` (lo que hace sin opciones): no guarda nada. Muestra cada fallida
 * (todas, o las de los ids), si entraría ahora y qué aceptadas posteriores
 * tocaron lo mismo, para decidir. `--aplicar`: reaplica los ids elegidos, en
 * ese orden, al final del log como acciones nuevas del sistema (con la hora
 * original en los datos). Repetirlo no duplica nada. DATABASE_URL va en la
 * terminal: el script no lee ningún `.env` (D4).
 */

const { values, positionals } = parseArgs({
  options: { simular: { type: "boolean" }, aplicar: { type: "boolean" } },
  allowPositionals: true,
});

async function main() {
  if (values.simular && values.aplicar) throw new Error("Es --simular o --aplicar, no los dos.");
  const db = getDb();

  if (!values.aplicar) {
    const fallidas = await simularFallidas(db, positionals.length > 0 ? positionals : undefined);
    if (fallidas.length === 0) return console.log("No hay fallidas (con esos ids).");
    for (const f of fallidas) {
      console.log(`${f.id} (seq ${f.seq}, ${f.tipo}) — falló: ${f.motivo}`);
      console.log(f.aplicaria ? "  Ahora entraría." : `  Ahora tampoco entraría: ${f.motivoAhora}`);
      if (f.tocadas.length === 0) console.log("  Ninguna aceptada posterior tocó lo mismo.");
      else console.log(`  Aceptadas posteriores que tocaron lo mismo: ${f.tocadas.map((t) => `${t.id} (seq ${t.seq}, ${t.tipo})`).join(", ")}`);
    }
    console.log("\nNo se guardó nada. Para reaplicar: --aplicar <id> [id…]");
    return;
  }

  if (positionals.length === 0) throw new Error("--aplicar necesita los ids elegidos.");
  for (const r of await reaplicarFallidas(db, positionals)) {
    const texto = { aplicada: "reaplicada", yaAplicada: "ya estaba reaplicada", noEsFallida: "no es una fallida; no se hizo nada", falla: `no entra: ${r.motivo}` }[r.resultado];
    console.log(`${r.id}: ${texto} (acción ${r.nuevoId})`);
  }
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
