import { Router, type IRouter } from "express";
import { db, playersTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { CreatePlayerBody, UpdatePlayerParams, UpdatePlayerBody, DeletePlayerParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/players", async (_req, res): Promise<void> => {
  const players = await db.select().from(playersTable).orderBy(asc(playersTable.name));
  res.json(players.map(p => ({
    id: p.id,
    name: p.name,
    email: p.email,
    rank: p.rank,
    previousRank: p.previousRank,
    createdAt: p.createdAt.toISOString(),
  })));
});

router.post("/players", async (req, res): Promise<void> => {
  const parsed = CreatePlayerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const allPlayers = await db.select().from(playersTable);
  const newRank = allPlayers.length + 1;

  const [player] = await db.insert(playersTable).values({
    name: parsed.data.name,
    email: parsed.data.email ?? null,
    rank: newRank,
  }).returning();

  res.status(201).json({
    id: player.id,
    name: player.name,
    email: player.email,
    rank: player.rank,
    previousRank: player.previousRank,
    createdAt: player.createdAt.toISOString(),
  });
});

router.patch("/players/:id", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdatePlayerParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdatePlayerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updateData: Record<string, unknown> = {};
  if (parsed.data.name != null) updateData.name = parsed.data.name;
  if (parsed.data.email !== undefined) updateData.email = parsed.data.email;

  const [player] = await db.update(playersTable).set(updateData).where(eq(playersTable.id, params.data.id)).returning();
  if (!player) {
    res.status(404).json({ error: "Player not found" });
    return;
  }

  res.json({
    id: player.id,
    name: player.name,
    email: player.email,
    rank: player.rank,
    previousRank: player.previousRank,
    createdAt: player.createdAt.toISOString(),
  });
});

router.delete("/players/:id", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeletePlayerParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db.delete(playersTable).where(eq(playersTable.id, params.data.id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Player not found" });
    return;
  }

  const remaining = await db.select().from(playersTable).orderBy(asc(playersTable.rank));
  for (let i = 0; i < remaining.length; i++) {
    await db.update(playersTable).set({ rank: i + 1 }).where(eq(playersTable.id, remaining[i].id));
  }

  res.json({ message: "Player deleted" });
});

export default router;
