import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";

import type { Rol } from "@/lib/servidor/acceso";
import { getDb } from "@/lib/servidor/db";
import { crearUsuario, UsuarioInvalido } from "@/lib/servidor/usuarios";

/**
 * Da de alta una cuenta (S3): el registro público está cerrado.
 *
 *   DATABASE_URL='<connection string de Neon>' npx tsx scripts/crear-usuario.ts \
 *     --nombre 'Juan Pérez' --email juan@ejemplo.com --rol 1
 *
 * `--rol` es `dueno`, `desarrollador`, `1` o `2` (encargado de ese local). Lo que falte se
 * pregunta; la clave se pregunta siempre, sin mostrarla, para que no quede en
 * el historial de la terminal. DATABASE_URL va en la terminal: el script no
 * lee ningún `.env` (D4).
 */

const { values } = parseArgs({
  options: { nombre: { type: "string" }, email: { type: "string" }, rol: { type: "string" } },
});

const terminal = createInterface({ input: process.stdin, output: process.stdout });
// Si la entrada se corta antes de contestar todo, no se queda esperando ni sale como si hubiera andado.
terminal.once("close", () => {
  console.error("\nSe cortó la entrada: no se creó ninguna cuenta.");
  process.exit(1);
});

async function preguntar(texto: string, oculto = false) {
  if (!oculto) return terminal.question(texto);
  // Lo que se escribe no se muestra: solo se ve la pregunta.
  const salida = process.stdout.write.bind(process.stdout);
  process.stdout.write = ((dato: string | Uint8Array) => (dato === texto ? salida(dato) : true)) as typeof process.stdout.write;
  try {
    return await terminal.question(texto);
  } finally {
    process.stdout.write = salida;
    salida("\n");
  }
}

function leerRol(texto: string): Rol | null {
  if (texto === "dueno" || texto === "desarrollador") return texto;
  if (texto === "1" || texto === "2") return Number(texto) as 1 | 2;
  return null;
}

async function main() {
  const nombre = values.nombre ?? (await preguntar("Nombre: "));
  const email = values.email ?? (await preguntar("Mail: "));
  const rol = leerRol(values.rol ?? (await preguntar("Rol (dueno, desarrollador, 1 o 2): ")));
  if (rol === null) throw new UsuarioInvalido("El rol es «dueno», «desarrollador», 1 o 2.");
  const clave = await preguntar("Clave (mínimo 8 caracteres): ", true);
  if ((await preguntar("Repetí la clave: ", true)) !== clave) throw new UsuarioInvalido("Las claves no coinciden.");

  const creado = await crearUsuario(getDb(), { nombre, email, clave, rol });
  console.log(`Listo: ${creado.email} (${creado.rol === "dueno" ? "dueño" : creado.rol === "desarrollador" ? "desarrollador" : `encargado del local ${creado.rol}`}).`);
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    console.error(error instanceof UsuarioInvalido ? error.message : error);
    process.exit(1);
  },
);
