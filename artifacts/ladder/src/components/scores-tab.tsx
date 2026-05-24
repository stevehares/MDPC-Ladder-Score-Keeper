import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useListScores, 
  useSubmitWeekScores,
  getListScoresQueryKey 
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

export default function ScoresTab() {
  const { data: players, isLoading } = useListScores();
  const submitScores = useSubmitWeekScores();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [scores, setScores] = useState<Record<number, string>>({});

  const handleClear = () => setScores({});

  const handleSubmit = () => {
    const entries = Object.entries(scores)
      .map(([playerId, scoreStr]) => ({
        playerId: parseInt(playerId, 10),
        score: parseInt(scoreStr, 10)
      }))
      .filter(e => !isNaN(e.score));

    if (entries.length === 0) {
      toast({ title: "No scores entered", variant: "destructive" });
      return;
    }

    submitScores.mutate(
      { data: { entries } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListScoresQueryKey() });
          toast({ title: "Scores submitted successfully" });
          setScores({});
        }
      }
    );
  };

  if (isLoading) return <div>Loading players...</div>;

  const sortedPlayers = [...(players ?? [])].sort((a, b) => a.rank - b.rank);

  return (
    <div className="space-y-6 flex flex-col h-[calc(100vh-200px)]">
      <div className="flex justify-between items-center flex-shrink-0">
        <h2 className="text-xl font-bold">Enter Weekly Scores</h2>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleClear}>Clear</Button>
          <Button onClick={handleSubmit} disabled={submitScores.isPending}>
            {submitScores.isPending ? "Submitting..." : "Submit Scores"}
          </Button>
        </div>
      </div>

      <div className="border rounded-md bg-card flex-1 overflow-auto">
        <Table>
          <TableHeader className="sticky top-0 bg-card z-10 shadow-sm">
            <TableRow>
              <TableHead className="w-20 text-center">Rank</TableHead>
              <TableHead>Player</TableHead>
              <TableHead className="w-48 text-right">Score</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedPlayers.map((player) => (
              <TableRow key={player.id}>
                <TableCell className="text-center font-bold">{player.rank}</TableCell>
                <TableCell className="font-medium">{player.name}</TableCell>
                <TableCell className="text-right">
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={scores[player.id] || ""}
                    onChange={(e) => setScores(s => ({ ...s, [player.id]: e.target.value }))}
                    className="w-24 ml-auto text-right font-mono"
                    placeholder="--"
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
