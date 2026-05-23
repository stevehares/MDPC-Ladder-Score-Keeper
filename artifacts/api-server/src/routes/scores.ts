import { Router, type IRouter } from "express";
import { db, playersTable, weeklyScoresTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { SubmitWeekScoresBody, AdminUpdateScoresBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/scores", async (_req, res): Promise<void> => {
  const players = await db.select().from(playersTable).orderBy(asc(playersTable.rank));
  const allScores = await db.select().from(weeklyScoresTable);

  const scoresByPlayerId = new Map(allScores.map(s => [s.playerId, s]));

  const result = players.map(player => {
    const scoreRow = scoresByPlayerId.get(player.id);
    const scores: (number | null)[] = scoreRow
      ? [scoreRow.week1, scoreRow.week2, scoreRow.week3, scoreRow.week4, scoreRow.week5,
         scoreRow.week6, scoreRow.week7, scoreRow.week8, scoreRow.week9, scoreRow.week10]
      : Array(10).fill(null);

    const played = scores.filter(s => s !== null);
    const gamesPlayed = played.length;
    const averageScore = gamesPlayed > 0 ? played.reduce((a, b) => a + (b as number), 0) / gamesPlayed : null;

    return {
      id: player.id,
      name: player.name,
      email: player.email,
      rank: player.rank,
      scores,
      gamesPlayed,
      averageScore,
    };
  });

  res.json(result);
});

router.post("/scores/submit", async (req, res): Promise<void> => {
  const parsed = SubmitWeekScoresBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  for (const entry of parsed.data.entries) {
    const existing = await db.select().from(weeklyScoresTable).where(eq(weeklyScoresTable.playerId, entry.playerId));
    const scoreRow = existing[0];

    if (!scoreRow) {
      await db.insert(weeklyScoresTable).values({
        playerId: entry.playerId,
        week1: entry.score,
        week2: null, week3: null, week4: null, week5: null,
        week6: null, week7: null, week8: null, week9: null, week10: null,
      });
    } else {
      const weeks: (number | null)[] = [
        scoreRow.week1, scoreRow.week2, scoreRow.week3, scoreRow.week4, scoreRow.week5,
        scoreRow.week6, scoreRow.week7, scoreRow.week8, scoreRow.week9, scoreRow.week10,
      ];

      const firstEmpty = weeks.findIndex(w => w === null);

      if (firstEmpty >= 0) {
        weeks[firstEmpty] = entry.score;
      } else {
        weeks.shift();
        weeks.push(entry.score);
      }

      await db.update(weeklyScoresTable).set({
        week1: weeks[0], week2: weeks[1], week3: weeks[2], week4: weeks[3], week5: weeks[4],
        week6: weeks[5], week7: weeks[6], week8: weeks[7], week9: weeks[8], week10: weeks[9],
      }).where(eq(weeklyScoresTable.playerId, entry.playerId));
    }
  }

  res.json({ message: "Scores submitted" });
});

router.put("/scores/admin", async (req, res): Promise<void> => {
  const parsed = AdminUpdateScoresBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  for (const playerScores of parsed.data.players) {
    const weeks = playerScores.scores.slice(0, 10);
    while (weeks.length < 10) weeks.push(null);

    const existing = await db.select().from(weeklyScoresTable).where(eq(weeklyScoresTable.playerId, playerScores.playerId));

    const scoreData = {
      week1: weeks[0] ?? null, week2: weeks[1] ?? null, week3: weeks[2] ?? null,
      week4: weeks[3] ?? null, week5: weeks[4] ?? null, week6: weeks[5] ?? null,
      week7: weeks[6] ?? null, week8: weeks[7] ?? null, week9: weeks[8] ?? null,
      week10: weeks[9] ?? null,
    };

    if (existing.length === 0) {
      await db.insert(weeklyScoresTable).values({ playerId: playerScores.playerId, ...scoreData });
    } else {
      await db.update(weeklyScoresTable).set(scoreData).where(eq(weeklyScoresTable.playerId, playerScores.playerId));
    }
  }

  res.json({ message: "Scores updated" });
});

export default router;
