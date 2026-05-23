import { pgTable, serial, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { playersTable } from "./players";

export const gameSessionsTable = pgTable("game_sessions", {
  id: serial("id").primaryKey(),
  weekLabel: text("week_label").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const gameSessionPlayersTable = pgTable("game_session_players", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").notNull().references(() => gameSessionsTable.id, { onDelete: "cascade" }),
  playerId: integer("player_id").notNull().references(() => playersTable.id, { onDelete: "cascade" }),
  isPlaying: boolean("is_playing").notNull().default(false),
  outReason: text("out_reason"),
});

export const insertGameSessionSchema = createInsertSchema(gameSessionsTable).omit({ id: true, createdAt: true });
export const insertGameSessionPlayerSchema = createInsertSchema(gameSessionPlayersTable).omit({ id: true });

export type InsertGameSession = z.infer<typeof insertGameSessionSchema>;
export type InsertGameSessionPlayer = z.infer<typeof insertGameSessionPlayerSchema>;
export type GameSession = typeof gameSessionsTable.$inferSelect;
export type GameSessionPlayer = typeof gameSessionPlayersTable.$inferSelect;
