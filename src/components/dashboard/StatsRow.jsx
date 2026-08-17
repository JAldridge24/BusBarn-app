import { Card } from "@/components/ui/card";
import { Bus, Zap, Hammer, Droplets, CheckCircle2 } from "lucide-react";

export default function StatsRow({ builds, tasks }) {
  const activeBuilds = builds.filter(b => b.status === "in_progress").length;
  const completedBuilds = builds.filter(b => b.status === "completed").length;
  // Only count subtasks (exclude Master Task headers) for open/done counts
  const subtasksOnly = tasks.filter(t => t.task_tier === "subtask" && !t.is_template);
  const pendingTasks = subtasksOnly.filter(t => t.status !== "done").length;
  const doneTasks = subtasksOnly.filter(t => t.status === "done").length;

  const stats = [
    { label: "Active Builds", value: activeBuilds, icon: Bus, color: "text-amber-500 bg-amber-500/10" },
    { label: "Completed", value: completedBuilds, icon: CheckCircle2, color: "text-emerald-500 bg-emerald-500/10" },
    { label: "Open Tasks", value: pendingTasks, icon: Zap, color: "text-blue-500 bg-blue-500/10" },
    { label: "Tasks Done", value: doneTasks, icon: CheckCircle2, color: "text-violet-500 bg-violet-500/10" },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {stats.map(({ label, value, icon: Icon, color }) => (
        <Card key={label} className="p-5 border-0 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color.split(" ")[1]}`}>
              <Icon className={`w-5 h-5 ${color.split(" ")[0]}`} />
            </div>
          </div>
          <p className="text-2xl font-bold tracking-tight">{value}</p>
          <p className="text-sm text-muted-foreground mt-0.5">{label}</p>
        </Card>
      ))}
    </div>
  );
}