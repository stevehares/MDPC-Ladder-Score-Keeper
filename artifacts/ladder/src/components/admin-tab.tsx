import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useListScores, 
  useAdminUpdateScores,
  getListScoresQueryKey 
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

export default function AdminTab() {
  const { data: players, isLoading } = useListScores();
  const updateScores = useAdminUpdateScores();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [localScores, setLocalScores] = useState<Record<number, (number|null)[]>>({});
  const initialized = useRef(false);

  useEffect(() => {
    if (players && !initialized.current) {
      const initial: Record<number, (number|null)[]> = {};
      players.forEach(p => {
        initial[p.id] = [...p.scores];
      });
      setLocalScores(initial);
      initialized.current = true;
    }
  }, [players]);

  const handleScoreChange = (playerId: number, weekIdx: number, val: string) => {
    setLocalScores(prev => {
      const playerScores = [...(prev[playerId] || [])];
      playerScores[weekIdx] = val === "" ? null : parseInt(val, 10);
      return { ...prev, [playerId]: playerScores };
    });
  };

  const handleSaveAll = () => {
    const payload = Object.entries(localScores).map(([id, scores]) => ({
      playerId: parseInt(id, 10),
      scores
    }));

    updateScores.mutate(
      { data: { players: payload } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListScoresQueryKey() });
          toast({ title: "All scores updated successfully" });
        }
      }
    );
  };

  if (isLoading) return <div>Loading data...</div>;

  return (
    <div className="space-y-6 flex flex-col h-[calc(100vh-200px)]">
      <div className="flex justify-between items-center flex-shrink-0">
        <h2 className="text-xl font-bold">Admin: Edit All Scores</h2>
        <Button onClick={handleSaveAll} disabled={updateScores.isPending}>
          {updateScores.isPending ? "Saving..." : "Save All"}
        </Button>
      </div>

      <div className="border rounded-md bg-card flex-1 overflow-auto">
        <Table>
          <TableHeader className="sticky top-0 bg-card z-10 shadow-sm">
            <TableRow>
              <TableHead className="w-16 text-center">Rank</TableHead>
              <TableHead className="min-w-[150px]">Player</TableHead>
              {Array.from({ length: 10 }).map((_, i) => (
                <TableHead key={i} className="w-20 text-center px-1">W{i + 1}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {players?.map((player) => {
              const pScores = localScores[player.id] || player.scores;
              return (
                <TableRow key={player.id}>
                  <TableCell className="text-center font-bold">{player.rank}</TableCell>
                  <TableCell className="font-medium whitespace-nowrap">{player.name}</TableCell>
                  {Array.from({ length: 10 }).map((_, i) => (
                    <TableCell key={i} className="p-1">
                      <Input
                        type="number"
                        value={pScores[i] ?? ""}
                        onChange={(e) => handleScoreChange(player.id, i, e.target.value)}
                        className="w-16 text-center px-1 h-8 font-mono text-sm"
                        placeholder="-"
                      />
                    </TableCell>
                  ))}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
