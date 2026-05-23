import { useQueryClient } from "@tanstack/react-query";
import { 
  useListRankings, 
  usePublishRankings,
  getListRankingsQueryKey
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { ArrowUp, ArrowDown, Minus } from "lucide-react";

export default function RankingsTab() {
  const { data: rankings, isLoading } = useListRankings();
  const publishRankings = usePublishRankings();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handlePublish = () => {
    if (window.confirm("Publish rankings? This will recalculate ranks based on average scores and send emails.")) {
      publishRankings.mutate(undefined, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListRankingsQueryKey() });
          toast({ title: "Rankings published successfully" });
        }
      });
    }
  };

  if (isLoading) return <div>Loading rankings...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold">Current Rankings</h2>
        <Button onClick={handlePublish} disabled={publishRankings.isPending}>
          {publishRankings.isPending ? "Publishing..." : "Publish Rankings"}
        </Button>
      </div>

      <div className="border rounded-md bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16 text-center">Rank</TableHead>
              <TableHead className="w-16 text-center">Change</TableHead>
              <TableHead>Player</TableHead>
              <TableHead className="text-right">Games</TableHead>
              <TableHead className="text-right">Avg Score</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rankings?.map((player) => {
              const change = player.rankChange || 0;
              const absChange = Math.abs(change);
              const isUp = change > 0;
              const isDown = change < 0;
              
              return (
                <TableRow key={player.id}>
                  <TableCell className="text-center font-bold">{player.rank}</TableCell>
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
            {rankings?.length === 0 && (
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
  );
}
