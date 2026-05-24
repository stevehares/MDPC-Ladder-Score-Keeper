import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useListScores, 
  useListPlayers,
  useAdminUpdateScores,
  useChangeUsername,
  useChangePassword,
  getListScoresQueryKey 
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowUp, ArrowDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function AdminTab() {
  const { data: players, isLoading } = useListScores();
  const { data: allPlayers } = useListPlayers();
  const updateScores = useAdminUpdateScores();
  const changeUsername = useChangeUsername();
  const changePassword = useChangePassword();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const prevRankMap = new Map<number, number | null>(
    (allPlayers ?? []).map(p => [p.id, p.previousRank ?? null])
  );

  const [localScores, setLocalScores] = useState<Record<number, (number|null)[]>>({});
  const initialized = useRef(false);

  // Username form
  const [unCurrentPw, setUnCurrentPw] = useState("");
  const [newUsername, setNewUsername] = useState("");

  // Password form
  const [pwCurrentPw, setPwCurrentPw] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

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

  const handleChangeUsername = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim()) return;
    changeUsername.mutate(
      { data: { currentPassword: unCurrentPw, newUsername: newUsername.trim() } },
      {
        onSuccess: () => {
          toast({ title: "Username updated — use the new name to sign in next time" });
          setUnCurrentPw("");
          setNewUsername("");
        },
        onError: (err: any) => {
          toast({ title: "Failed to update username", description: err?.response?.data?.error ?? "Unknown error", variant: "destructive" });
        }
      }
    );
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast({ title: "Passwords do not match", variant: "destructive" });
      return;
    }
    if (newPassword.length < 6) {
      toast({ title: "New password must be at least 6 characters", variant: "destructive" });
      return;
    }
    changePassword.mutate(
      { data: { currentPassword: pwCurrentPw, newPassword } },
      {
        onSuccess: () => {
          toast({ title: "Password updated" });
          setPwCurrentPw("");
          setNewPassword("");
          setConfirmPassword("");
        },
        onError: (err: any) => {
          toast({ title: "Failed to update password", description: err?.response?.data?.error ?? "Unknown error", variant: "destructive" });
        }
      }
    );
  };

  if (isLoading) return <div>Loading data...</div>;

  return (
    <div className="space-y-8">
      <div className="space-y-4 flex flex-col" style={{ minHeight: "400px" }}>
        <div className="flex justify-between items-center flex-shrink-0">
          <h2 className="text-xl font-bold">Edit All Scores</h2>
          <Button onClick={handleSaveAll} disabled={updateScores.isPending}>
            {updateScores.isPending ? "Saving..." : "Save All"}
          </Button>
        </div>

        <div className="border rounded-md bg-card overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-card z-10 shadow-sm">
              <TableRow>
                <TableHead className="w-16 text-center">Rank</TableHead>
                <TableHead className="w-20 text-center">Prev</TableHead>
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
                    <TableCell className="text-center">
                      {(() => {
                        const prev = prevRankMap.get(player.id);
                        if (prev == null) return <span className="text-muted-foreground text-sm">—</span>;
                        const change = prev - player.rank;
                        return (
                          <span className="flex items-center justify-center gap-0.5 text-sm font-mono">
                            {prev}
                            {change > 0 && <ArrowUp className="w-3 h-3 text-green-600" />}
                            {change < 0 && <ArrowDown className="w-3 h-3 text-destructive" />}
                          </span>
                        );
                      })()}
                    </TableCell>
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

      <div className="border-t pt-6">
        <h2 className="text-xl font-bold mb-4">Account Settings</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Change Username</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangeUsername} className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-muted-foreground">Current Password</label>
                  <Input
                    type="password"
                    value={unCurrentPw}
                    onChange={(e) => setUnCurrentPw(e.target.value)}
                    placeholder="Enter current password"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-muted-foreground">New Username</label>
                  <Input
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="New username"
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={changeUsername.isPending}>
                  {changeUsername.isPending ? "Updating..." : "Update Username"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Change Password</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-muted-foreground">Current Password</label>
                  <Input
                    type="password"
                    value={pwCurrentPw}
                    onChange={(e) => setPwCurrentPw(e.target.value)}
                    placeholder="Enter current password"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-muted-foreground">New Password</label>
                  <Input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-muted-foreground">Confirm New Password</label>
                  <Input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={changePassword.isPending}>
                  {changePassword.isPending ? "Updating..." : "Update Password"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
