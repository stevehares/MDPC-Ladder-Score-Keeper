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

  const handleUpdateEmail = (id: number, email: string) => {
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
      { data: { name: newName, email: newEmail } },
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

  return (
    <div className="space-y-8">
      <div className="border rounded-md bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[300px]">Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead className="w-[80px] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {players?.map((player) => (
              <TableRow key={player.id}>
                <TableCell className="font-medium">{player.name}</TableCell>
                <TableCell>
                  <Input
                    defaultValue={player.email || ""}
                    onBlur={(e) => {
                      if (e.target.value !== (player.email || "")) {
                        handleUpdateEmail(player.id, e.target.value);
                      }
                    }}
                    placeholder="No email"
                    className="max-w-md h-8"
                  />
                </TableCell>
                <TableCell className="text-right">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => handleDelete(player.id, player.name)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {players?.length === 0 && (
              <TableRow>
                <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
                  No players found. Add one below.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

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
              />
            </div>
            <div className="space-y-1.5 flex-1 max-w-xs">
              <label className="text-sm font-medium text-muted-foreground">Email (Optional)</label>
              <Input 
                value={newEmail} 
                onChange={(e) => setNewEmail(e.target.value)} 
                placeholder="john@example.com" 
                type="email"
              />
            </div>
            <Button type="submit" disabled={createPlayer.isPending}>
              {createPlayer.isPending ? "Adding..." : "Add Player"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
