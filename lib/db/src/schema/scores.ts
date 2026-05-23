import { pgTable, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { playersTable } from "./players";

export const weeklyScoresTable = pgTable("weekly_scores", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id").notNull().references(() => playersTable.id, { onDelete: "cascade" }),
  week1: integer("week1"),
  week2: integer("week2"),
  week3: integer("week3"),
  week4: integer("week4"),
  week5: integer("week5"),
  week6: integer("week6"),
  week7: integer("week7"),
  week8: integer("week8"),
  week9: integer("week9"),
  week10: integer("week10"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertWeeklyScoreSchema = createInsertSchema(weeklyScoresTable).omit({ id: true, updatedAt: true });
export type InsertWeeklyScore = z.infer<typeof insertWeeklyScoreSchema>;
export type WeeklyScore = typeof weeklyScoresTable.$inferSelect;
