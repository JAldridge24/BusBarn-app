import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Clock, Circle, CheckCircle2, AlertTriangle } from "lucide-react";

const statusConfig = {
  todo:        { label: "To Do",       icon: Circle,        className: "bg-secondary text-secondary-foreground" },
  in_progress: { label: "In Progress", icon: Clock,         className: "bg-amber-100 text-amber-700 border-amber-200" },
  review:      { label: "Review",      icon: AlertTriangle, className: "bg-blue-100 text-blue-700 border-blue-200" },
  done:        { label: "Done",        icon: CheckCircle2,  className: "bg-emerald-100 text-emerald-700 border-emerald-200" },
};

const phaseColors = {
  electrical: "bg-amber-400",
  carpentry:  "bg-orange-400",
  plumbing:   "bg-blue-400",
  finishing:  "bg-violet-400",
  inspection: "bg-emerald-400",
};

function Initials({ name }) {
  if (!name) return (
    <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-[10px] font-semibold text-muted-foreground shrink-0">
      ?
    </div>
  );
  const parts = name.trim().split(" ");
  const initials = parts.map(p => p[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[10px] font-bold shrink-0">
      {initials}
    </div>
  );
}

export default function ShopActivityFeed({ tasks, builds }) {
  // Show all active tasks (not done), sorted: in_progress first, then review, then todo
  const statusOrder = { in_progress: 0, review: 1, todo: 2, done: 3 };
  const feedTasks = [...tasks]
    .filter(t => t.status !== "done")
    .sort((a, b) => (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9));

  if (feedTasks.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground text-sm">
        <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-400" />
        <p>No active tasks across the shop.</p>
      </div>
    );
  }

  return (
    <div className="border border-border rounded-xl overflow-hidden">
      <div className="max-h-[420px] overflow-y-auto divide-y divide-border">
        {feedTasks.map(task => {
          const build = builds.find(b => b.id === task.bus_build_id);
          const status = statusConfig[task.status] || statusConfig.todo;
          const StatusIcon = status.icon;

          return (
            <Link
              key={task.id}
              to={`/builds/${task.bus_build_id}`}
              className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50 transition-colors group"
            >
              <Initials name={task.assigned_to} />

              <div className={cn("w-1.5 h-1.5 rounded-full shrink-0", phaseColors[task.phase] || "bg-primary")} />

              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate group-hover:text-accent transition-colors">
                  {task.title}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  {build && <span className="text-[11px] text-muted-foreground truncate">{build.name}</span>}
                  {task.assigned_to && (
                    <span className="text-[11px] text-muted-foreground">· {task.assigned_to}</span>
                  )}
                </div>
              </div>

              <Badge variant="outline" className={cn("text-[10px] flex items-center gap-1 py-0 shrink-0", status.className)}>
                <StatusIcon className="w-3 h-3" />
                {status.label}
              </Badge>
            </Link>
          );
        })}
      </div>
    </div>
  );
}