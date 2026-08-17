import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Calendar, ChevronRight } from "lucide-react";
import { format } from "date-fns";

const statusConfig = {
  planning:    { label: "Planning",     className: "bg-blue-100 text-blue-700 border-blue-200" },
  in_progress: { label: "In Progress",  className: "bg-amber-100 text-amber-700 border-amber-200" },
  on_hold:     { label: "On Hold",      className: "bg-red-100 text-red-700 border-red-200" },
  completed:   { label: "Completed",    className: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  all_done:    { label: "Complete ✓",   className: "bg-emerald-500 text-white border-emerald-600" },
};

const phaseLabels = {
  electrical: "Electrical",
  carpentry: "Carpentry",
  plumbing: "Plumbing",
  finishing: "Finishing",
  inspection: "Inspection",
};

export default function BusBuildCard({ build, tasks }) {
  const buildTasks = tasks.filter(t => t.bus_build_id === build.id && t.task_tier === "subtask" && !t.is_template);
  const doneTasks = buildTasks.filter(t => t.status === "done").length;
  const total = buildTasks.length;
  const progress = total > 0 ? Math.round((doneTasks / total) * 100) : 0;
  const isAllDone = total > 0 && doneTasks === total;
  const status = isAllDone ? statusConfig.all_done : (statusConfig[build.status] || statusConfig.planning);

  return (
    <Link to={`/builds/${build.id}`}>
      <Card className="p-5 border-0 shadow-sm hover:shadow-md transition-all duration-300 cursor-pointer group">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-semibold text-base group-hover:text-accent transition-colors leading-tight">
                {build.name}
              </h3>
              {build.archived && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-500 border border-slate-200 shrink-0">
                  Archived
                </span>
              )}
            </div>
            {build.client && (
              <p className="text-sm text-muted-foreground mt-0.5">{build.client}</p>
            )}
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-accent transition-colors shrink-0 mt-1" />
        </div>

        <div className="flex items-center gap-2 mb-4">
          <Badge variant="outline" className={status.className}>
            {status.label}
          </Badge>
          {build.current_phase && (
            <Badge variant="outline" className="bg-secondary/50">
              {phaseLabels[build.current_phase]}
            </Badge>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{doneTasks}/{total} tasks</span>
            <span>{progress}%</span>
          </div>
          <Progress value={progress} className="h-1.5" />
        </div>

        {build.target_completion && (
          <div className="flex items-center gap-1.5 mt-3 text-xs text-muted-foreground">
            <Calendar className="w-3.5 h-3.5" />
            <span>Due {format(new Date(build.target_completion), "MMM d, yyyy")}</span>
          </div>
        )}
      </Card>
    </Link>
  );
}