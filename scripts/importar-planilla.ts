/*
 * Importa los clientes de la planilla del cliente (S6).
 *
 *   npx tsx scripts/importar-planilla.ts "<ruta.xlsx>"             simula: solo cuenta
 *   npx tsx scripts/importar-planilla.ts "<ruta.xlsx>" --aplicar   da de alta contra DATABASE_URL
 *
 * Los datos son reales: solo se leen al correr y solo se muestran cantidades,
 * nunca nombres, teléfonos ni patentes. `--aplicar` manda un `altaCliente`
 * por teléfono como el dueño; el id sale del teléfono y de los datos, así que
 * correrlo de nuevo con la misma planilla no duplica nada y con la planilla
 * corregida aplica lo nuevo. DATABASE_URL va en la terminal (nunca de
 * producción desde local, S2).
 */
import { leerArgumentos, leerHojas } from "@/lib/importar/cli";
import { contextoDelDueno, importarClientes, patentesDeOtro, simularAltas } from "@/lib/importar/aplicar";
import { leerPlanilla } from "@/lib/importar/planilla";
import { traerEstado } from "@/lib/servidor/comandos";
import { getDb } from "@/lib/servidor/db";
import { horaDePared } from "@/lib/sincronizacion/reloj";

async function main() {
  const { ruta, aplicar } = leerArgumentos(process.argv.slice(2));
  const { hojas, filas } = await leerHojas(ruta);
  const { clientes, omitidas } = leerPlanilla(filas);

  console.log(`Hojas de días leídas: ${hojas} (BALANCE no se lee)`);
  console.log(`Clientes a dar de alta (uno por teléfono): ${clientes.length}`);
  console.log(`  con nombre: ${clientes.filter((c) => c.nombre).length}`);
  console.log(`  con patente: ${clientes.filter((c) => c.patente).length}`);
  console.log(`  con modelo: ${clientes.filter((c) => c.modelo).length}`);
  console.log(`Filas omitidas: sin teléfono ${omitidas.sinTelefono}, teléfono inválido ${omitidas.telefonoInvalido}`);
  if (!aplicar) {
    console.log(`Patentes que no se suman porque ya son de otro cliente (dentro de la planilla): ${patentesDeOtro(simularAltas(clientes), clientes)}`);
    console.log("Simulación: no se guardó nada. Para guardar, agregá --aplicar.");
    return;
  }

  const db = getDb();
  const dueno = await contextoDelDueno(db);
  const resultados = await importarClientes(db, dueno, clientes, horaDePared(new Date()));
  const rechazos = new Map<string, number>();
  for (const r of resultados) if (!r.aceptada) rechazos.set(r.motivo ?? "", (rechazos.get(r.motivo ?? "") ?? 0) + 1);
  console.log(`Aceptadas: ${resultados.filter((r) => r.aceptada).length}`);
  for (const [motivo, n] of rechazos) console.log(`Rechazadas (${motivo}): ${n}`);
  const estado = (await traerEstado(db, dueno, null))!.estado;
  console.log(`Patentes que no se suman porque ya son de otro cliente (contra la base): ${patentesDeOtro(estado, clientes)}`);
}

main().then(
  () => process.exit(0),
  (e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
