import { useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListRankings,
  usePublishRankings,
  useListScores,
  getListRankingsQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { ArrowUp, ArrowDown, Minus, Copy } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

const LINE_COLORS = [
  "#4ade80", "#60a5fa", "#f97316", "#e879f9", "#facc15",
  "#34d399", "#fb7185", "#38bdf8", "#a78bfa", "#f472b6",
  "#86efac", "#93c5fd", "#fbbf24", "#c084fc", "#6ee7b7",
];

export default function RankingsTab() {
  const { data: rankings, isLoading } = useListRankings();
  const { data: scoreData } = useListScores();
  const publishRankings = usePublishRankings();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Sort highest average score first; players with no score go to the bottom
  const sorted = useMemo(() => {
    if (!rankings) return [];
    return [...rankings].sort((a, b) => {
      if (a.averageScore == null && b.averageScore == null) return 0;
      if (a.averageScore == null) return 1;
      if (b.averageScore == null) return -1;
      return b.averageScore - a.averageScore;
    });
  }, [rankings]);

  // Build recharts data: one entry per week, keyed by player name
  const chartData = useMemo(() => {
    if (!scoreData || scoreData.length === 0) return [];

    // Find the last week index that has at least one score
    let lastWeekWithData = -1;
    for (let w = 9; w >= 0; w--) {
      if (scoreData.some((p) => p.scores[w] != null)) {
        lastWeekWithData = w;
        break;
      }
    }
    if (lastWeekWithData < 0) return [];

    return Array.from({ length: lastWeekWithData + 1 }, (_, w) => {
      const entry: Record<string, number | string> = { week: `Wk ${w + 1}` };
      scoreData.forEach((p) => {
        if (p.scores[w] != null) entry[p.name] = p.scores[w] as number;
      });
      return entry;
    });
  }, [scoreData]);

  // Players that have at least one score — sorted by avg desc for legend order
  const activePlayers = useMemo(() => {
    if (!scoreData) return [];
    return scoreData
      .filter((p) => p.scores.some((s) => s != null))
      .sort((a, b) => {
        if (a.averageScore == null) return 1;
        if (b.averageScore == null) return -1;
        return (b.averageScore ?? 0) - (a.averageScore ?? 0);
      });
  }, [scoreData]);

  const buildRankingLines = (data: typeof rankings): string[] => {
    if (!data) return [];
    const display = [...data].sort((a, b) => {
      if (a.averageScore == null && b.averageScore == null) return 0;
      if (a.averageScore == null) return 1;
      if (b.averageScore == null) return -1;
      return b.averageScore - a.averageScore;
    });

    const lines: string[] = [
      "MDPC Ladder League — Current Rankings",
      "======================================",
      "",
    ];
    display.forEach((p, i) => {
      const avg = p.averageScore != null ? p.averageScore.toFixed(2) : "n/a";
      const prev = p.previousRank != null ? `  (prev rank #${p.previousRank})` : "";
      lines.push(`#${i + 1}  ${p.name}  —  avg ${avg}${prev}`);
    });
    lines.push("");
    lines.push("Good luck this week!");
    return lines;
  };

  const buildMailto = (updatedRankings: typeof rankings) => {
    if (!updatedRankings) return;
    const recipients = updatedRankings
      .filter((p) => p.email)
      .map((p) => p.email as string)
      .join(",");
    const subject = encodeURIComponent("MDPC Ladder League — Updated Rankings");
    const body = encodeURIComponent(buildRankingLines(updatedRankings).join("\n"));
    window.location.href = `mailto:${recipients}?subject=${subject}&body=${body}`;
  };

  const handleCopy = () => {
    if (!rankings) return;
    const text = buildRankingLines(rankings).join("\n");
    navigator.clipboard.writeText(text)
      .then(() => toast({ title: "Rankings copied to clipboard" }))
      .catch(() => toast({ title: "Copy failed", description: "Your browser may not support clipboard access.", variant: "destructive" }));
  };

  const handlePublish = () => {
    if (window.confirm("Publish rankings? This will recalculate ranks based on average scores, then open your email app with the new standings.")) {
      publishRankings.mutate(undefined, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListRankingsQueryKey() }).then(() => {
            buildMailto(rankings);
            toast({ title: "Rankings published — your email app should open shortly" });
          });
        },
      });
    }
  };

  if (isLoading) return <div>Loading rankings...</div>;

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-bold">Current Rankings</h2>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleCopy} disabled={!rankings || rankings.length === 0}>
              <Copy className="h-4 w-4 mr-2" />
              Copy to Clipboard
            </Button>
            <Button onClick={handlePublish} disabled={publishRankings.isPending}>
              {publishRankings.isPending ? "Publishing..." : "Publish Rankings"}
            </Button>
          </div>
        </div>

        <div className="border rounded-md bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12 text-center">#</TableHead>
                <TableHead className="w-16 text-center">Change</TableHead>
                <TableHead>Player</TableHead>
                <TableHead className="text-right">Games</TableHead>
                <TableHead className="text-right">Avg Score</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((player, i) => {
                const change = player.rankChange || 0;
                const absChange = Math.abs(change);
                const isUp = change > 0;
                const isDown = change < 0;

                return (
                  <TableRow key={player.id}>
                    <TableCell className="text-center font-bold text-muted-foreground">{i + 1}</TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center">
                        {isUp ? (
                          <div className="flex items-center text-accent" title={`Up ${absChange}`}>
                            <ArrowUp className="w-4 h-4 mr-1" strokeWidth={absChange > 2 ? 3 : 2} />
                            <span className="text-xs font-semibold">{absChange}</span>
                          </div>
                        ) : isDown ? (
                          <div className="flex items-center text-destructive" title={`Down ${absChange}`}>
                            <ArrowDown className="w-4 h-4 mr-1" strokeWidth={absChange > 2 ? 3 : 2} />
                            <span className="text-xs font-semibold">{absChange}</span>
                          </div>
                        ) : (
                          <Minus className="w-4 h-4 text-muted-foreground" />
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">{player.name}</TableCell>
                    <TableCell className="text-right">{player.gamesPlayed}</TableCell>
                    <TableCell className="text-right font-mono">
                      {player.averageScore != null ? player.averageScore.toFixed(2) : "-"}
                    </TableCell>
                  </TableRow>
                );
              })}
              {sorted.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                    No rankings available.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {chartData.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xl font-bold">Score History</h2>
          <div className="border rounded-md bg-card p-4">
            <ResponsiveContainer width="100%" height={380}>
              <LineChart data={chartData} margin={{ top: 8, right: 24, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="week"
                  tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={{ stroke: "hsl(var(--border))" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                  width={32}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "6px",
                    fontSize: "12px",
                  }}
                  labelStyle={{ fontWeight: 600, marginBottom: 4 }}
                />
                <Legend
                  wrapperStyle={{ fontSize: "12px", paddingTop: "12px" }}
                />
                {activePlayers.map((p, idx) => (
                  <Line
                    key={p.id}
                    type="monotone"
                    dataKey={p.name}
                    stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                    connectNulls={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
