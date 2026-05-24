import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useListPlayers, 
  useUpdatePlayer, 
  useDeletePlayer, 
  useCreatePlayer,
  getListPlayersQueryKey 
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

export default function PlayersTab() {
  const { data: players, isLoading } = useListPlayers();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const updatePlayer = useUpdatePlayer();
  const deletePlayer = useDeletePlayer();
  const createPlayer = useCreatePlayer();

  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");

  const handleUpdateName = (id: number, name: string, original: string) => {
    if (!name.trim() || name === original) return;
    updatePlayer.mutate(
      { id, data: { name: name.trim() } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListPlayersQueryKey() });
          toast({ title: "Name updated" });
        }
      }
    );
  };

  const handleUpdateEmail = (id: number, email: string, original: string) => {
    if (email === original) return;
    updatePlayer.mutate(
      { id, data: { email } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListPlayersQueryKey() });
          toast({ title: "Email updated" });
        }
      }
    );
  };

  const handleDelete = (id: number, name: string) => {
    if (window.confirm(`Are you sure you want to delete ${name}?`)) {
      deletePlayer.mutate(
        { id },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListPlayersQueryKey() });
            toast({ title: "Player deleted" });
          }
        }
      );
    }
  };

  const handleAddPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    
    createPlayer.mutate(
      { data: { name: newName.trim(), email: newEmail || undefined } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListPlayersQueryKey() });
          toast({ title: "Player added" });
          setNewName("");
          setNewEmail("");
        }
      }
    );
  };

  if (isLoading) return <div>Loading players...</div>;

  const sortedPlayers = [...(players ?? [])].sort((a, b) => {
    const lastName = (name: string) => {
      const parts = name.trim().split(/\s+/);
      return parts[parts.length - 1].toLowerCase();
    };
    return lastName(a.name).localeCompare(lastName(b.name));
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add New Player</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddPlayer} className="flex gap-4 items-end">
            <div className="space-y-1.5 flex-1 max-w-xs">
              <label className="text-sm font-medium text-muted-foreground">Name</label>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="John Doe"
                required
                data-testid="input-new-name"
              />
            </div>
            <div className="space-y-1.5 flex-1 max-w-xs">
              <label className="text-sm font-medium text-muted-foreground">Email (Optional)</label>
              <Input
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="john@example.com"
                type="email"
                data-testid="input-new-email"
              />
            </div>
            <Button type="submit" disabled={createPlayer.isPending} data-testid="button-add-player">
              {createPlayer.isPending ? "Adding..." : "Add Player"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="border rounded-md bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[260px]">Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead className="w-[60px] text-right">Del</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedPlayers.map((player) => (
              <TableRow key={player.id} data-testid={`row-player-${player.id}`}>
                <TableCell>
                  <Input
                    key={`name-${player.id}-${player.name}`}
                    defaultValue={player.name}
                    onBlur={(e) => handleUpdateName(player.id, e.target.value, player.name)}
                    className="h-8 font-medium"
                    data-testid={`input-name-${player.id}`}
                  />
                </TableCell>
                <TableCell>
                  <Input
                    key={`email-${player.id}-${player.email}`}
                    defaultValue={player.email || ""}
                    onBlur={(e) => handleUpdateEmail(player.id, e.target.value, player.email || "")}
                    placeholder="No email"
                    className="h-8"
                    data-testid={`input-email-${player.id}`}
                  />
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => handleDelete(player.id, player.name)}
                    data-testid={`button-delete-${player.id}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {sortedPlayers.length === 0 && (
              <TableRow>
                <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
                  No players yet. Add one above.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
