import { useState, useEffect, useRef, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useGetGameSession, 
  useUpdateGameSession, 
  useGetGameSheets,
  useListPlayers,
  getGetGameSessionQueryKey,
  getGetGameSheetsQueryKey
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

export default function GamesTab() {
  const { data: session, isLoading: sessionLoading } = useGetGameSession();
  const { data: sheets, isLoading: sheetsLoading } = useGetGameSheets();
  const { data: allPlayers } = useListPlayers();
  
  const updateSession = useUpdateGameSession();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [players, setPlayers] = useState<any[]>([]);
  const [printingGroupId, setPrintingGroupId] = useState<number | null>(null);
  const [printAll, setPrintAll] = useState(false);
  const initialized = useRef(false);

  useEffect(() => {
    if (!session) return;
    if (!initialized.current) {
      setPlayers(session.players.map(p => ({ ...p })));
      initialized.current = true;
      return;
    }
    // On subsequent refetches, only add players not yet tracked locally
    setPlayers(prev => {
      const existingIds = new Set(prev.map((p: any) => p.playerId));
      const newOnes = session.players.filter(p => !existingIds.has(p.playerId));
      if (newOnes.length === 0) return prev;
      return [...prev, ...newOnes.map(p => ({ ...p }))];
    });
  }, [session]);

  const playerMap = useMemo(() => {
    const map = new Map<number, string>();
    if (allPlayers) allPlayers.forEach(p => map.set(p.id, p.name));
    return map;
  }, [allPlayers]);

  const handleNewWeek = () => {
    if (!window.confirm("Start a new week? This will clear all playing/out selections for this week.")) return;
    initialized.current = false;
    const reset = players.map(p => ({ ...p, isPlaying: false, outReason: null }));
    setPlayers(reset);
    updateSession.mutate(
      { data: { players: reset } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetGameSessionQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetGameSheetsQueryKey() });
          toast({ title: "New week started — all selections cleared" });
        }
      }
    );
  };

  const handleGenerate = () => {
    updateSession.mutate(
      { data: { players } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetGameSheetsQueryKey() });
          toast({ title: "Games generated successfully" });
        }
      }
    );
  };

  const handlePrint = (groupId: number | null) => {
    if (groupId === null) {
      setPrintAll(true);
      setPrintingGroupId(null);
    } else {
      setPrintAll(false);
      setPrintingGroupId(groupId);
    }
    setTimeout(() => {
      window.print();
      setPrintAll(false);
      setPrintingGroupId(null);
    }, 100);
  };

  if (sessionLoading || sheetsLoading) return <div>Loading games...</div>;

  return (
    <div className="space-y-8">
      <div className="no-print space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-bold">This Week's Players</h2>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleNewWeek} disabled={updateSession.isPending} data-testid="button-new-week">
              New Week
            </Button>
            <Button onClick={handleGenerate} disabled={updateSession.isPending} data-testid="button-generate-games">
              {updateSession.isPending ? "Generating..." : "Generate Games"}
            </Button>
          </div>
        </div>

        <div className="border rounded-md bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16 text-center">Playing</TableHead>
                <TableHead className="w-[300px]">Player</TableHead>
                <TableHead>Out Reason</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {players.map((p, idx) => {
                const playerName = playerMap.get(p.playerId) || "Player " + p.playerId;
                return (
                  <TableRow key={p.playerId}>
                    <TableCell className="text-center">
                      <Checkbox
                        checked={p.isPlaying}
                        onCheckedChange={(c) => {
                          const newPlayers = [...players];
                          newPlayers[idx] = { ...newPlayers[idx], isPlaying: !!c };
                          setPlayers(newPlayers);
                        }}
                        data-testid={`checkbox-playing-${p.playerId}`}
                      />
                    </TableCell>
                    <TableCell className="font-medium">{playerName}</TableCell>
                    <TableCell>
                      <Input
                        value={p.outReason || ""}
                        onChange={(e) => {
                          const newPlayers = [...players];
                          newPlayers[idx] = { ...newPlayers[idx], outReason: e.target.value };
                          setPlayers(newPlayers);
                        }}
                        disabled={p.isPlaying}
                        placeholder={p.isPlaying ? "" : "Reason (e.g. Vacation)"}
                        className="max-w-md h-8"
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="space-y-6">
        <div className="flex justify-between items-center no-print">
          <h2 className="text-xl font-bold">Generated Game Sheets</h2>
          {sheets && sheets.length > 0 && (
            <Button variant="outline" onClick={() => handlePrint(null)}>
              Print All Sheets
            </Button>
          )}
        </div>

        {sheets?.map((group) => {
          const isPrintingThis = printAll || printingGroupId === group.groupNumber;
          // Derive round count from actual matchup data (3 for groups of 4, 5 for groups of 5)
          const roundCount = group.matchups[0]?.length ?? 0;

          return (
            <div
              key={group.groupNumber}
              className={`game-sheet-container ${isPrintingThis ? 'is-printing' : ''}`}
            >
              <Card className="game-sheet mb-6">
                <CardHeader className="flex flex-row items-center justify-between no-print">
                  <CardTitle>
                    Group {group.groupNumber} — {group.size} Players &nbsp;|&nbsp; Play to {group.pointsToWin} &nbsp;|&nbsp; Switch sides at {group.switchSidesAt}
                  </CardTitle>
                  <Button variant="secondary" size="sm" onClick={() => handlePrint(group.groupNumber)}>
                    Print
                  </Button>
                </CardHeader>
                <CardContent className="print:pt-4">
                  <div className="hidden print:block mb-3 text-center">
                    <h2 className="text-xl font-bold border-b pb-1">MDPC Ladder — Group {group.groupNumber}</h2>
                    <p className="text-sm mt-0.5">
                      Play to {group.pointsToWin} pts &nbsp;·&nbsp; Switch sides at {group.switchSidesAt} pts
                    </p>
                  </div>
                  <Table className="border print:border-black">
                    <TableHeader>
                      <TableRow className="print:border-black">
                        <TableHead className="w-[180px] border-r print:border-black print:text-black">Player</TableHead>
                        <TableHead className="w-14 border-r print:border-black print:text-black text-center">Drop</TableHead>
                        {Array.from({ length: roundCount }).map((_, i) => (
                          <TableHead key={i} className="border-r print:border-black print:text-black text-center">
                            Round {i + 1}
                          </TableHead>
                        ))}
                        <TableHead className="w-16 border-r print:border-black print:text-black text-center">Total</TableHead>
                        {group.size === 5 && (
                          <TableHead className="w-16 print:border-black print:text-black text-center">Total+1</TableHead>
                        )}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {group.players.map((p, i) => (
                        <TableRow key={p.playerId} className="print:border-black print-row-tall">
                          <TableCell className="font-bold border-r print:border-black print:text-black">
                            {p.name}
                          </TableCell>
                          <TableCell className="border-r print:border-black print:text-black text-center font-mono">
                            {p.dropScore != null ? p.dropScore : ""}
                          </TableCell>
                          {group.matchups[i].map((cell, j) => {
                            const isBye = cell === "BYE";
                            return (
                              <TableCell key={j} className="border-r print:border-black print:text-black p-0 relative">
                                {isBye ? (
                                  <div className="absolute inset-0 flex items-center justify-center">
                                    <span className="font-bold text-muted-foreground print:text-gray-400">BYE</span>
                                  </div>
                                ) : (
                                  <div className="absolute inset-0 flex flex-col items-start justify-start p-1">
                                    <span className="text-[10px] text-muted-foreground print:text-gray-600 leading-none">
                                      {cell}
                                    </span>
                                  </div>
                                )}
                              </TableCell>
                            );
                          })}
                          <TableCell className="border-r print:border-black print:text-black"></TableCell>
                          {group.size === 5 && (
                            <TableCell className="print:border-black print:text-black"></TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          );
        })}
        {sheets?.length === 0 && (
          <div className="text-center text-muted-foreground py-12 border border-dashed rounded-md bg-card no-print">
            No game sheets generated for this week. Tick players above then click Generate Games.
          </div>
        )}
      </div>
    </div>
  );
}
