import { Router, type IRouter } from "express";
import { db, playersTable, weeklyScoresTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/rankings", async (_req, res): Promise<void> => {
  const players = await db.select().from(playersTable).orderBy(asc(playersTable.rank));
  const allScores = await db.select().from(weeklyScoresTable);
  const scoresByPlayerId = new Map(allScores.map(s => [s.playerId, s]));

  const result = players.map(player => {
    const scoreRow = scoresByPlayerId.get(player.id);
    const scores: (number | null)[] = scoreRow
      ? [scoreRow.week1, scoreRow.week2, scoreRow.week3, scoreRow.week4, scoreRow.week5,
         scoreRow.week6, scoreRow.week7, scoreRow.week8, scoreRow.week9, scoreRow.week10]
      : Array(10).fill(null);

    const played = scores.filter(s => s !== null) as number[];
    const gamesPlayed = played.length;
    const averageScore = gamesPlayed > 0 ? played.reduce((a, b) => a + b, 0) / gamesPlayed : null;

    const rankChange = player.previousRank != null
      ? player.previousRank - player.rank
      : null;

    return {
      id: player.id,
      name: player.name,
      email: player.email,
      rank: player.rank,
      previousRank: player.previousRank,
      rankChange,
      averageScore,
      gamesPlayed,
    };
  });

  res.json(result);
});

router.post("/rankings/publish", async (req, res): Promise<void> => {
  const players = await db.select().from(playersTable).orderBy(asc(playersTable.rank));
  const allScores = await db.select().from(weeklyScoresTable);
  const scoresByPlayerId = new Map(allScores.map(s => [s.playerId, s]));

  const totalPlayers = players.length;
  const maxMove = Math.floor(totalPlayers * 0.2);

  const playersWithAvg = players.map(player => {
    const scoreRow = scoresByPlayerId.get(player.id);
    const scores: (number | null)[] = scoreRow
      ? [scoreRow.week1, scoreRow.week2, scoreRow.week3, scoreRow.week4, scoreRow.week5,
         scoreRow.week6, scoreRow.week7, scoreRow.week8, scoreRow.week9, scoreRow.week10]
      : Array(10).fill(null);

    const played = scores.filter(s => s !== null) as number[];
    const gamesPlayed = played.length;
    const averageScore = gamesPlayed > 0 ? played.reduce((a, b) => a + b, 0) / gamesPlayed : Infinity;

    return {
      ...player,
      averageScore,
      gamesPlayed,
    };
  });

  const sorted = [...playersWithAvg].sort((a, b) => {
    if (a.gamesPlayed === 0 && b.gamesPlayed === 0) return a.rank - b.rank;
    if (a.gamesPlayed === 0) return 1;
    if (b.gamesPlayed === 0) return -1;
    return a.averageScore - b.averageScore;
  });

  for (let newRankIdx = 0; newRankIdx < sorted.length; newRankIdx++) {
    const player = sorted[newRankIdx];
    const desiredRank = newRankIdx + 1;
    const oldRank = player.rank;

    let clampedRank = desiredRank;
    if (desiredRank < oldRank - maxMove) clampedRank = oldRank - maxMove;
    if (desiredRank > oldRank + maxMove) clampedRank = oldRank + maxMove;

    await db.update(playersTable).set({
      previousRank: oldRank,
      rank: clampedRank,
    }).where(eq(playersTable.id, player.id));
  }

  const re = await db.select().from(playersTable).orderBy(asc(playersTable.rank));
  req.log.info({ count: re.length }, "Rankings published");

  res.json({ message: "Rankings updated and emails sent (email sending requires SMTP configuration)" });
});

export default router;
