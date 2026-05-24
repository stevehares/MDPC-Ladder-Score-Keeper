import { Router, type IRouter } from "express";
import { db, playersTable, weeklyScoresTable, gameSessionsTable, gameSessionPlayersTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { UpdateGameSessionBody } from "@workspace/api-zod";

const router: IRouter = Router();

async function getOrCreateCurrentSession() {
  const sessions = await db.select().from(gameSessionsTable).orderBy(asc(gameSessionsTable.id));
  if (sessions.length > 0) return sessions[sessions.length - 1];

  const now = new Date();
  const weekLabel = `Week of ${now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
  const [session] = await db.insert(gameSessionsTable).values({ weekLabel }).returning();
  return session;
}

router.get("/games/session", async (req, res): Promise<void> => {
  const session = await getOrCreateCurrentSession();
  const players = await db.select().from(playersTable).orderBy(asc(playersTable.rank));
  const sessionPlayers = await db.select().from(gameSessionPlayersTable).where(eq(gameSessionPlayersTable.sessionId, session.id));

  const spMap = new Map(sessionPlayers.map(sp => [sp.playerId, sp]));

  const playerList = players.map(p => {
    const sp = spMap.get(p.id);
    return {
      playerId: p.id,
      isPlaying: sp ? sp.isPlaying : false,
      outReason: sp?.outReason ?? null,
    };
  });

  res.json({
    id: session.id,
    weekLabel: session.weekLabel,
    players: playerList,
  });
});

router.put("/games/session", async (req, res): Promise<void> => {
  const parsed = UpdateGameSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const session = await getOrCreateCurrentSession();

  await db.delete(gameSessionPlayersTable).where(eq(gameSessionPlayersTable.sessionId, session.id));

  for (const player of parsed.data.players) {
    await db.insert(gameSessionPlayersTable).values({
      sessionId: session.id,
      playerId: player.playerId,
      isPlaying: player.isPlaying,
      outReason: player.outReason ?? null,
    });
  }

  const players = await db.select().from(playersTable).orderBy(asc(playersTable.rank));
  const sessionPlayers = await db.select().from(gameSessionPlayersTable).where(eq(gameSessionPlayersTable.sessionId, session.id));
  const spMap = new Map(sessionPlayers.map(sp => [sp.playerId, sp]));

  const playerList = players.map(p => {
    const sp = spMap.get(p.id);
    return {
      playerId: p.id,
      isPlaying: sp ? sp.isPlaying : false,
      outReason: sp?.outReason ?? null,
    };
  });

  res.json({ id: session.id, weekLabel: session.weekLabel, players: playerList });
});

router.get("/games/sheets", async (_req, res): Promise<void> => {
  const session = await getOrCreateCurrentSession();
  const sessionPlayers = await db.select().from(gameSessionPlayersTable)
    .where(eq(gameSessionPlayersTable.sessionId, session.id));

  const playingIds = new Set(sessionPlayers.filter(sp => sp.isPlaying).map(sp => sp.playerId));

  const allPlayers = await db.select().from(playersTable).orderBy(asc(playersTable.rank));
  const playingPlayers = allPlayers.filter(p => playingIds.has(p.id));

  const allScores = await db.select().from(weeklyScoresTable);
  const scoresByPlayerId = new Map(allScores.map(s => [s.playerId, s]));

  const groups: unknown[] = [];
  const count = playingPlayers.length;
  if (count === 0) {
    res.json(groups);
    return;
  }

  const groupAssignments = makeGroups(count);
  let playerIdx = 0;

  for (let g = 0; g < groupAssignments.length; g++) {
    const size = groupAssignments[g];
    const groupPlayers = playingPlayers.slice(playerIdx, playerIdx + size);
    playerIdx += size;

    const pointsToWin = size === 4 ? 15 : 11;
    const switchSidesAt = size === 4 ? 8 : 6;

    const gpWithScores = groupPlayers.map(p => {
      const scoreRow = scoresByPlayerId.get(p.id);
      const scores: (number | null)[] = scoreRow
        ? [scoreRow.week1, scoreRow.week2, scoreRow.week3, scoreRow.week4, scoreRow.week5,
           scoreRow.week6, scoreRow.week7, scoreRow.week8, scoreRow.week9, scoreRow.week10]
        : Array(10).fill(null);

      const allFilled = scores.every(s => s !== null);
      const dropScore = allFilled ? scores[0] : null;

      return {
        playerId: p.id,
        name: p.name,
        rank: p.rank,
        dropScore,
        scores,
      };
    });

    const matchups = buildMatchupMatrix(gpWithScores);

    groups.push({
      groupNumber: g + 1,
      size,
      pointsToWin,
      switchSidesAt,
      players: gpWithScores,
      matchups,
    });
  }

  res.json(groups);
});

function makeGroups(total: number): number[] {
  if (total <= 0) return [];
  if (total < 4) return [total];

  // Find non-negative integers a, b where 4a + 5b = total
  for (let b = Math.floor(total / 5); b >= 0; b--) {
    const rem = total - b * 5;
    if (rem >= 0 && rem % 4 === 0) {
      const a = rem / 4;
      const groups: number[] = [];
      for (let i = 0; i < a; i++) groups.push(4);
      for (let i = 0; i < b; i++) groups.push(5);
      return groups;
    }
  }

  // Fallback for totals that can't be split exactly (e.g. 6, 7, 11):
  // Fill groups of 5 and absorb any small remainder into the last group
  const groups: number[] = [];
  let rem = total;
  while (rem > 5) { groups.push(5); rem -= 5; }
  if (rem > 0) {
    if (groups.length > 0) groups[groups.length - 1] += rem;
    else groups.push(rem);
  }
  return groups;
}

// Doubles round-robin for 4 players — 3 rounds, each player partners with every other player once.
// matrix[playerIdx][roundIdx] = "w/ [Partner]"
function buildDoubles4(players: { name: string }[]): string[][] {
  const schedule: [number, number][][] = [
    [[0, 1], [2, 3]],
    [[0, 2], [1, 3]],
    [[0, 3], [1, 2]],
  ];
  const matrix: string[][] = Array.from({ length: 4 }, () => Array(3).fill(""));
  for (let r = 0; r < 3; r++) {
    for (const [a, b] of schedule[r]) {
      const pair = `${players[a].name} & ${players[b].name}`;
      matrix[a][r] = pair;
      matrix[b][r] = pair;
    }
  }
  return matrix;
}

// Doubles round-robin for 5 players — 5 rounds, one BYE per round.
// Every pair of players is partners exactly once across the 5 rounds.
// matrix[playerIdx][roundIdx] = "w/ [Partner]" | "BYE"
function buildDoubles5(players: { name: string }[]): string[][] {
  const schedule: { teams: [number, number][]; bye: number }[] = [
    { teams: [[0, 1], [2, 3]], bye: 4 },
    { teams: [[0, 2], [3, 4]], bye: 1 },
    { teams: [[0, 3], [1, 4]], bye: 2 },
    { teams: [[0, 4], [1, 2]], bye: 3 },
    { teams: [[1, 3], [2, 4]], bye: 0 },
  ];
  const matrix: string[][] = Array.from({ length: 5 }, () => Array(5).fill(""));
  for (let r = 0; r < 5; r++) {
    const { teams, bye } = schedule[r];
    matrix[bye][r] = "BYE";
    for (const [a, b] of teams) {
      const pair = `${players[a].name} & ${players[b].name}`;
      matrix[a][r] = pair;
      matrix[b][r] = pair;
    }
  }
  return matrix;
}

function buildMatchupMatrix(players: { name: string }[]): string[][] {
  if (players.length === 4) return buildDoubles4(players);
  if (players.length === 5) return buildDoubles5(players);
  // Fallback — shouldn't occur given makeGroups constraints
  return players.map((_, i) =>
    players.filter((_, j) => j !== i).map(p => p.name)
  );
}

export default router;
