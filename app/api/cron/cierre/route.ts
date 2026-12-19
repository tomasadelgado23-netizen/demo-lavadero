import { atenderCierre } from "@/lib/servidor/cierre";
import { getDb } from "@/lib/servidor/db";

/**
 * El cierre de las 21 (S5). Lo llama el cron de Vercel (`vercel.json`, 00:00
 * UTC = 21:00 en Córdoba) con `Authorization: Bearer ${CRON_SECRET}`. La
 * lógica está en `lib/servidor/cierre.ts`; la base se arma recién acá (D3).
 */
export async function GET(request: Request) {
  return atenderCierre(getDb, request.headers.get("authorization"), process.env.CRON_SECRET, new Date());
}
