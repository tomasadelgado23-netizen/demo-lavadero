/*
 * Importa los clientes de la planilla del cliente (S6).
 *
 *   npx tsx scripts/importar-planilla.ts "<ruta.xlsx>"             simula: solo cuenta
 *   npx tsx scripts/importar-planilla.ts "<ruta.xlsx>" --aplicar   da de alta contra DATABASE_URL
 *
 * Los datos son reales: solo se leen al correr y solo se muestran cantidades,
 * nunca nombres, teléfonos ni patentes. `--aplicar` manda un `altaCliente`
 * por teléfono como el dueño; el id sale del teléfono, así que correrlo de
 * nuevo no duplica nada. DATABASE_URL va en la terminal (nunca de producción
 * desde local, S2).
 */
import readXlsxFile from "read-excel-file/node";

import { contextoDelDueno, importarClientes } from "@/lib/importar/aplicar";
import { filasDeHoja, leerPlanilla } from "@/lib/importar/planilla";
import { getDb } from "@/lib/servidor/db";
import { horaDePared } from "@/lib/sincronizacion/reloj";

const USO = 'Uso: npx tsx scripts/importar-planilla.ts "<ruta.xlsx>" [--simular | --aplicar]';

async function main() {
  const args = process.argv.slice(2);
  const rutas = args.filter((a) => !a.startsWith("--"));
  const opciones = args.filter((a) => a.startsWith("--"));
  if (rutas.length !== 1 || opciones.some((o) => o !== "--simular" && o !== "--aplicar") || opciones.length > 1) throw new Error(USO);
  const aplicar = opciones[0] === "--aplicar";

  const hojas = await readXlsxFile(rutas[0]);
  const delDia = hojas.filter((h) => h.sheet.trim().toUpperCase() !== "BALANCE");
  const filas = delDia.flatMap((h) => filasDeHoja(h.data));
  const { clientes, omitidas } = leerPlanilla(filas);

  console.log(`Hojas de días leídas: ${delDia.length} (BALANCE no se lee)`);
  console.log(`Clientes a dar de alta (uno por teléfono): ${clientes.length}`);
  console.log(`  con nombre: ${clientes.filter((c) => c.nombre).length}`);
  console.log(`  con patente: ${clientes.filter((c) => c.patente).length}`);
  console.log(`  con modelo: ${clientes.filter((c) => c.modelo).length}`);
  console.log(`Filas omitidas: sin teléfono ${omitidas.sinTelefono}, teléfono inválido ${omitidas.telefonoInvalido}`);
  if (!aplicar) {
    console.log("Simulación: no se guardó nada. Para guardar, agregá --aplicar.");
    return;
  }

  const db = getDb();
  const resultados = await importarClientes(db, await contextoDelDueno(db), clientes, horaDePared(new Date()));
  const rechazos = new Map<string, number>();
  for (const r of resultados) if (!r.aceptada) rechazos.set(r.motivo ?? "", (rechazos.get(r.motivo ?? "") ?? 0) + 1);
  console.log(`Aceptadas: ${resultados.filter((r) => r.aceptada).length}`);
  for (const [motivo, n] of rechazos) console.log(`Rechazadas (${motivo}): ${n}`);
}

main().then(
  () => process.exit(0),
  (e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
