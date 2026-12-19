import { defineConfig } from "drizzle-kit";

// drizzle-kit corre fuera de Next y no lee archivos de entorno: DATABASE_URL
// tiene que venir del entorno del proceso (D4: la pone Tomás, no el agente).
//
// `generate` solo lee el esquema y escribe SQL: no se conecta. Solo se exige
// DATABASE_URL en los comandos que de verdad abren conexión.
const COMANDOS_CON_BASE = new Set(["migrate", "push", "pull", "studio"]);
const comando = process.argv[2];

if (COMANDOS_CON_BASE.has(comando) && !process.env.DATABASE_URL) {
  throw new Error(`drizzle-kit ${comando} necesita DATABASE_URL en el entorno (D4).`);
}

export default defineConfig({
  schema: "./lib/servidor/esquema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  verbose: true,
  strict: true,
});
