import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle, type NeonDatabase } from "drizzle-orm/neon-serverless";
import ws from "ws";

import * as esquema from "./esquema";

// El driver de Neon habla por WebSocket y Node no trae uno. Se usa Pool (y no
// la variante HTTP) porque Better Auth necesita transacciones.
if (!neonConfig.webSocketConstructor) {
  neonConfig.webSocketConstructor = ws;
}

// En desarrollo Next recarga módulos en caliente: sin este cache cada recarga
// abriría un pool nuevo y Neon terminaría rechazando conexiones.
const global_ = globalThis as unknown as {
  poolLavadero?: Pool;
  dbLavadero?: NeonDatabase<typeof esquema>;
};

/**
 * Conexión a Neon, armada la primera vez que se pide y no al importar (D3):
 * así `next build` compila sin DATABASE_URL y el error aparece recién cuando
 * de verdad hay que consultar.
 */
export function getDb(): NeonDatabase<typeof esquema> {
  if (global_.dbLavadero) return global_.dbLavadero;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "Falta DATABASE_URL: la connection string de Neon (rama dev en local, D4).",
    );
  }

  const pool = global_.poolLavadero ?? new Pool({ connectionString });
  const db = drizzle(pool, { schema: esquema });

  if (process.env.NODE_ENV !== "production") {
    global_.poolLavadero = pool;
    global_.dbLavadero = db;
  }
  return db;
}
