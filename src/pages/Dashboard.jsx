import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Plus, Bus, CheckCircle2, Zap, Users, Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Link } from "react-router-dom";

import NewBuildDialog from "@/components/builds/NewBuildDialog";
import UpcomingMilestones from "@/components/dashboard/UpcomingMilestones";
import CrewWhereabouts from "@/components/dashboard/CrewWhereabouts";
import OverdueAlerts from "@/components/dashboard/OverdueAlerts";
import ShopOverview from "@/components/dashboard/ShopOverview";
import TaskKanban from "@/components/dashboard/TaskKanban";

export default function Dashboard() {
  const [showNewBuild, setShowNewBuild] = useState(false);
  const queryClient = useQueryClient();

  const { data: currentUser } = useQuery({
    queryKey: ["currentUser"],
    queryFn: () => base44.auth.me(),
  });

  const { data: builds = [], isLoading: loadingBuilds } = useQuery({
    queryKey: ["builds"],
    queryFn: () => base44.entities.BusBuild.list("-created_date"),
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => base44.entities.Task.list(),
    staleTime: 0,
    refetchOnMount: "always",
  });

  const { data: crew = [] } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const res = await base44.functions.invoke('getAllUsers', {});
      return res.data.users || [];
    },
  });

  const createBuild = useMutation({
    mutationFn: (data) => base44.entities.BusBuild.create(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["builds"] }),
  });

  // Live sync — invalidate tasks cache whenever any Task changes
  useEffect(() => {
    const unsub = base44.entities.Task.subscribe(() => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    });
    return unsub;
  }, [queryClient]);

  const activeBuilds = builds
    .filter(b => !b.archived)
    .sort((a, b) => {
      const numA = parseInt((a.name || "").match(/\d+/)?.[0] || "0", 10);
      const numB = parseInt((b.name || "").match(/\d+/)?.[0] || "0", 10);
      return numA - numB;
    });
  const completedBuilds = builds.filter(b => b.status === "completed" && !b.archived);
  const openTasks = tasks.filter(t => !t.is_template && t.task_tier === "subtask" && t.status !== "done").length;
  const doneTasks = tasks.filter(t => !t.is_template && t.task_tier === "subtask" && t.status === "done").length;
  const activeCrewCount = crew.filter(u => u.full_name && u.full_name.trim().length > 0).length;
  const pendingInviteCount = crew.filter(u => !u.full_name || u.full_name.trim().length === 0).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {currentUser ? `Good morning, ${(currentUser.display_name || currentUser.full_name)?.split(" ")[0]} 👋` : "Command Center"}
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">Shop status at a glance</p>
        </div>
        {currentUser?.role === "admin" && (
          <Button onClick={() => setShowNewBuild(true)} className="gap-2 shrink-0">
            <Plus className="w-4 h-4" />
            New Build
          </Button>
        )}
      </div>

      {/* Top stats strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Active Builds", value: activeBuilds.length, icon: Bus, color: "text-amber-500 bg-amber-500/10" },
          { label: "Completed", value: completedBuilds.length, icon: CheckCircle2, color: "text-emerald-500 bg-emerald-500/10" },
          { label: "Open Tasks", value: openTasks, icon: Zap, color: "text-blue-500 bg-blue-500/10" },
          { label: "Active Crew", value: activeCrewCount, icon: Users, color: "text-violet-500 bg-violet-500/10" },
        ].map(({ label, value, icon: Icon, color }) => (
          <Card key={label} className="p-4 border-0 shadow-sm flex items-center gap-4">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${color.split(" ")[1]}`}>
              <Icon className={`w-5 h-5 ${color.split(" ")[0]}`} />
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight leading-none">{value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
            </div>
          </Card>
        ))}
      </div>

      {/* Pending Invites banner — admin only */}
      {currentUser?.role === "admin" && pendingInviteCount > 0 && (
        <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Clock className="w-4 h-4 text-amber-500" />
            <span>{pendingInviteCount} pending invite{pendingInviteCount > 1 ? "s" : ""} — awaiting first login</span>
          </div>
          <Link to="/users" className="text-xs font-semibold text-amber-700 underline underline-offset-2 hover:text-amber-900">
            View Users →
          </Link>
        </div>
      )}

      {/* Kanban — full width */}
      <div className="-mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8">
        <TaskKanban
          tasks={tasks}
          builds={builds}
          isReadOnly={currentUser?.role !== "admin"}
          onUpdateTask={(id, data) => base44.entities.Task.update(id, data).then(() => queryClient.invalidateQueries({ queryKey: ["tasks"] }))}
        />
      </div>

      {/* Milestones + Overdue side by side */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <UpcomingMilestones tasks={tasks} builds={builds} />
        <OverdueAlerts tasks={tasks} builds={builds} />
      </div>

      {/* Build health overview */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold">Build Health</h2>
          <Link to="/builds" className="text-xs text-muted-foreground hover:text-accent transition-colors">
            View all →
          </Link>
        </div>
        <ShopOverview builds={activeBuilds} tasks={tasks} />
        {activeBuilds.length === 0 && !loadingBuilds && (
          <div className="text-center py-12 text-muted-foreground border-2 border-dashed border-border rounded-xl">
            <Bus className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <p className="font-medium">No active builds</p>
            <p className="text-sm mt-1">Click <strong>New Build</strong> to get started</p>
          </div>
        )}
      </div>

      {/* Crew Whereabouts — bottom */}
      {crew.length > 0 && (
        <CrewWhereabouts crew={crew} tasks={tasks} builds={builds} />
      )}

      <NewBuildDialog
        open={showNewBuild}
        onClose={() => setShowNewBuild(false)}
        onSave={(data) => createBuild.mutate(data)}
      />
    </div>
  );
}