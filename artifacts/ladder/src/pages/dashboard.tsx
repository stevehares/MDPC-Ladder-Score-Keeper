import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useLogout, getGetMeQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PlayersTab from "@/components/players-tab";
import RankingsTab from "@/components/rankings-tab";
import GamesTab from "@/components/games-tab";
import ScoresTab from "@/components/scores-tab";
import AdminTab from "@/components/admin-tab";

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const logoutMutation = useLogout();

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSuccess: () => {
        queryClient.setQueryData(getGetMeQueryKey(), null);
        setLocation("/login");
      }
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-muted/10">
      <header className="border-b bg-background no-print">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary rounded flex items-center justify-center">
              <span className="text-primary-foreground font-bold leading-none">M</span>
            </div>
            <h1 className="text-lg font-bold tracking-tight text-primary">MDPC Ladder</h1>
          </div>
          <Button variant="ghost" size="sm" onClick={handleLogout} disabled={logoutMutation.isPending}>
            Logout
          </Button>
        </div>
      </header>

      <main className="flex-1 container mx-auto px-4 py-8 max-w-5xl">
        <Tabs defaultValue="players" className="w-full">
          <TabsList className="w-full justify-start rounded-none border-b bg-transparent p-0 no-print h-auto">
            <TabsTrigger 
              value="players" 
              className="rounded-none border-b-2 border-transparent px-4 py-3 data-[state=active]:border-primary data-[state=active]:bg-transparent"
            >
              Players
            </TabsTrigger>
            <TabsTrigger 
              value="rankings" 
              className="rounded-none border-b-2 border-transparent px-4 py-3 data-[state=active]:border-primary data-[state=active]:bg-transparent"
            >
              Rankings
            </TabsTrigger>
            <TabsTrigger 
              value="games" 
              className="rounded-none border-b-2 border-transparent px-4 py-3 data-[state=active]:border-primary data-[state=active]:bg-transparent"
            >
              Games
            </TabsTrigger>
            <TabsTrigger 
              value="scores" 
              className="rounded-none border-b-2 border-transparent px-4 py-3 data-[state=active]:border-primary data-[state=active]:bg-transparent"
            >
              Scores
            </TabsTrigger>
            <TabsTrigger 
              value="admin" 
              className="rounded-none border-b-2 border-transparent px-4 py-3 data-[state=active]:border-primary data-[state=active]:bg-transparent"
            >
              Admin
            </TabsTrigger>
          </TabsList>
          
          <div className="mt-6">
            <TabsContent value="players" className="m-0 focus-visible:outline-none">
              <PlayersTab />
            </TabsContent>
            <TabsContent value="rankings" className="m-0 focus-visible:outline-none">
              <RankingsTab />
            </TabsContent>
            <TabsContent value="games" className="m-0 focus-visible:outline-none">
              <GamesTab />
            </TabsContent>
            <TabsContent value="scores" className="m-0 focus-visible:outline-none">
              <ScoresTab />
            </TabsContent>
            <TabsContent value="admin" className="m-0 focus-visible:outline-none">
              <AdminTab />
            </TabsContent>
          </div>
        </Tabs>
      </main>
    </div>
  );
}
