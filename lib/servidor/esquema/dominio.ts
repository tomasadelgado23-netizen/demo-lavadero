import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  check,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { user } from "./auth";

/**
 * Quién es cada usuario para el lavadero (S3): el dueño y el desarrollador
 * ven todo; un encargado, solo su local. Sin fila acá, la cuenta no tiene acceso a nada.
 */
export const perfiles = pgTable(
  "perfiles",
  {
    usuarioId: text("usuario_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    rol: text("rol", { enum: ["dueno", "desarrollador", "encargado"] }).notNull(),
    local: smallint("local"),
  },
  (t) => [
    check(
      "perfiles_rol_local",
      sql`(${t.rol} IN ('dueno', 'desarrollador') AND ${t.local} IS NULL) OR (${t.rol} = 'encargado' AND ${t.local} IN (1, 2))`,
    ),
  ],
);

/**
 * Lista ordenada de comandos (D1). `id` lo genera el equipo: reenviar el mismo
 * comando choca con la PK y no duplica. `seq` es el orden del servidor, el que
 * usan los equipos para traer "lo nuevo desde mi último número".
 */
export const acciones = pgTable(
  "acciones",
  {
    id: text("id").primaryKey(),
    seq: bigserial("seq", { mode: "number" }).notNull().unique(),
    tipo: text("tipo").notNull(),
    datos: jsonb("datos").notNull(),
    hora: timestamp("hora", { withTimezone: true }).notNull(),
    // null = dato compartido entre locales (por ejemplo, clientes).
    local: smallint("local"),
    usuarioId: text("usuario_id")
      .notNull()
      .references(() => user.id),
    recibida: timestamp("recibida", { withTimezone: true }).defaultNow().notNull(),
    aceptada: boolean("aceptada").notNull(),
    motivo: text("motivo"),
  },
  (t) => [check("acciones_local", sql`${t.local} IS NULL OR ${t.local} IN (1, 2)`)],
);

/** Foto del `Estado` después de aplicar la acción `seq` (D1). */
export const instantaneas = pgTable("instantaneas", {
  seq: bigint("seq", { mode: "number" }).primaryKey(),
  estado: jsonb("estado").notNull(),
  creada: timestamp("creada", { withTimezone: true }).defaultNow().notNull(),
});
