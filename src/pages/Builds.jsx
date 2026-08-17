import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import BusBuildCard from "@/components/dashboard/BusBuildCard";
import NewBuildDialog from "@/components/builds/NewBuildDialog";
import BuildActionsMenu from "@/components/builds/BuildActionsMenu";
import ArchivedBuildsSection from "@/components/builds/ArchivedBuildsSection";

export default function Builds() {
  const [showNew, setShowNew] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);

  const { data: builds = [], isLoading } = useQuery({
    queryKey: ["builds"],
    queryFn: async () => {
      const allBuilds = await base44.entities.BusBuild.list();
      return allBuilds.sort((a, b) => {
        const numA = parseInt(a.name?.match(/\d+/)?.[0] || 0);
        const numB = parseInt(b.name?.match(/\d+/)?.[0] || 0);
        return numA - numB;
      });
    },
  });

  // Subscribe to build changes for real-time updates
  useEffect(() => {
    const unsubscribe = base44.entities.BusBuild.subscribe((event) => {
      if (event.type === "update" || event.type === "create" || event.type === "delete") {
        queryClient.invalidateQueries({ queryKey: ["builds"] });
      }
    });
    return unsubscribe;
  }, [queryClient]);

  const { data: tasks = [] } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => base44.entities.Task.list(),
  });

  const createBuild = useMutation({
    mutationFn: (data) => base44.entities.BusBuild.create(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["builds"] }),
  });

  // "archived" is a boolean flag on the entity, not a status value
  const activeBuilds = builds.filter(b => !b.archived);
  const archivedBuilds = builds.filter(b => b.archived);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Bus Builds</h1>
          <p className="text-muted-foreground text-sm mt-1">All your fabrication projects</p>
        </div>
        {currentUser?.role === "admin" && (
          <Button onClick={() => setShowNew(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            New Build
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-44 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : activeBuilds.length === 0 && archivedBuilds.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <p className="text-lg font-medium">No builds yet</p>
          <p className="text-sm mt-1">Create your first bus build to get started</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeBuilds.map(build => (
              <div key={build.id} className="relative group">
                <BusBuildCard build={build} tasks={tasks} />
                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <BuildActionsMenu build={build} tasks={tasks} currentUser={currentUser} />
                </div>
              </div>
            ))}
          </div>

          <ArchivedBuildsSection
            builds={archivedBuilds}
            tasks={tasks}
            currentUser={currentUser}
          />
        </>
      )}

      <NewBuildDialog
        open={showNew}
        onClose={() => setShowNew(false)}
        onSave={(data) => createBuild.mutate(data)}
      />
    </div>
  );
}