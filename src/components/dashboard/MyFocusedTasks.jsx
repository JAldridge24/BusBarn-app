import { Link } from "react-router-dom";
import { differenceInDays, parseISO, isValid } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { CheckCircle2, Clock, Circle, AlertTriangle } from "lucide-react";

const statusConfig = {
  todo:        { label: "To Do",       icon: Circle,       className: "bg-secondary text-secondary-foreground" },
  in_progress: { label: "In Progress", icon: Clock,        className: "bg-amber-100 text-amber-700 border-amber-200" },
  review:      { label: "Review",      icon: AlertTriangle,className: "bg-blue-100 text-blue-700 border-blue-200" },
  done:        { label: "Done",        icon: CheckCircle2, className: "bg-emerald-100 text-emerald-700 border-emerald-200" },
};

const phaseColors = {
  electrical: "bg-amber-400",
  carpentry:  "bg-orange-400",
  plumbing:   "bg-blue-400",
  finishing:  "bg-violet-400",
  inspection: "bg-emerald-400",
};

function getDueBadge(task) {
  if (task.status === "done") return null;
  const due = task.due_date ? parseISO(task.due_date) : task.end_date ? parseISO(task.end_date) : null;
  if (!due || !isValid(due)) return null;
  const diff = differenceInDays(due, new Date());
  if (diff < 0) return { label: "Overdue", className: "bg-red-100 text-red-700 border-red-200" };
  if (diff === 0) return { label: "Due Today", className: "bg-red-100 text-red-700 border-red-200" };
  if (diff <= 3) return { label: `Due in ${diff}d`, className: "bg-amber-100 text-amber-700 border-amber-200" };
  return null;
}

export default function MyFocusedTasks({ tasks, builds }) {
  const activeTasks = tasks.filter(t => t.status !== "done");

  if (activeTasks.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground text-sm">
        <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-400" />
        <p className="font-medium">All caught up!</p>
        <p>No active tasks assigned to you.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
      {activeTasks.map(task => {
        const build = builds.find(b => b.id === task.bus_build_id);
        const status = statusConfig[task.status] || statusConfig.todo;
        const StatusIcon = status.icon;
        const dueBadge = getDueBadge(task);
        const checklistDone = task.checklist?.filter(c => c.done).length || 0;
        const checklistTotal = task.checklist?.length || 0;

        return (
          <Link key={task.id} to={`/builds/${task.bus_build_id}`}>
            <Card className="p-4 border-0 shadow-sm hover:shadow-md transition-all cursor-pointer group h-full">
              <div className="flex items-start gap-2 mb-2">
                <div className={cn("w-2 h-2 rounded-full mt-1.5 shrink-0", phaseColors[task.phase] || "bg-primary")} />
                <p className="text-sm font-semibold leading-snug group-hover:text-accent transition-colors flex-1">
                  {task.title}
                </p>
              </div>
              {build && (
                <p className="text-[11px] text-muted-foreground mb-2 pl-4 truncate">{build.name}</p>
              )}
              <div className="flex items-center gap-1.5 pl-4 flex-wrap">
                <Badge variant="outline" className={cn("text-[10px] flex items-center gap-1 py-0", status.className)}>
                  <StatusIcon className="w-3 h-3" />
                  {status.label}
                </Badge>
                {dueBadge && (
                  <Badge variant="outline" className={cn("text-[10px] py-0", dueBadge.className)}>
                    {dueBadge.label}
                  </Badge>
                )}
                {checklistTotal > 0 && (
                  <span className="text-[10px] text-muted-foreground">✓ {checklistDone}/{checklistTotal}</span>
                )}
              </div>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}