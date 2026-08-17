import { Link } from "react-router-dom";
import { differenceInDays, parseISO, isValid } from "date-fns";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { AlertTriangle, CheckCircle2, Clock, ChevronRight } from "lucide-react";

const today = new Date();
today.setHours(0, 0, 0, 0);

function getTaskHealth(task) {
  if (task.status === "done") return "done";
  const due = task.due_date ? parseISO(task.due_date) : task.end_date ? parseISO(task.end_date) : null;
  if (!due || !isValid(due)) return "ok";
  const diff = differenceInDays(due, today);
  if (diff < 0) return "overdue";
  if (diff <= 3) return "warning";
  return "ok";
}

function getBuildHealthSummary(buildTasks) {
  const active = buildTasks.filter(t => t.status !== "done");
  const overdue = active.filter(t => getTaskHealth(t) === "overdue").length;
  const warning = active.filter(t => getTaskHealth(t) === "warning").length;
  if (overdue > 0) return { status: "red", label: "Overdue", count: overdue, icon: AlertTriangle };
  if (warning > 0) return { status: "yellow", label: "Due Soon", count: warning, icon: Clock };
  return { status: "green", label: "On Schedule", count: 0, icon: CheckCircle2 };
}

const healthStyles = {
  green:  { bar: "bg-emerald-500", badge: "bg-emerald-100 text-emerald-700 border-emerald-200", icon: "text-emerald-500", glow: "shadow-emerald-100" },
  yellow: { bar: "bg-amber-400",   badge: "bg-amber-100 text-amber-700 border-amber-200",     icon: "text-amber-500",   glow: "shadow-amber-100" },
  red:    { bar: "bg-red-500",     badge: "bg-red-100 text-red-700 border-red-200",            icon: "text-red-500",     glow: "shadow-red-100" },
};

function BuildHealthBar({ build, tasks }) {
  // Only subtasks count as real work items — exclude Master Task headers
  const buildTasks = tasks.filter(t => t.bus_build_id === build.id && t.task_tier === "subtask" && !t.is_template);
  const total = buildTasks.length;
  const done = buildTasks.filter(t => t.status === "done").length;
  const progress = total > 0 ? Math.round((done / total) * 100) : 0;
  const isAllDone = total > 0 && done === total;
  const health = isAllDone
    ? { status: "green", label: "Complete ✓", count: 0, icon: CheckCircle2 }
    : getBuildHealthSummary(buildTasks);
  const styles = healthStyles[health.status];
  const Icon = health.icon;

  // Per-task breakdown stripe
  const segments = buildTasks.map(t => getTaskHealth(t));

  return (
    <Link to={`/builds/${build.id}`}>
      <Card className={cn(
        "p-5 border-0 shadow-sm hover:shadow-md transition-all cursor-pointer group",
        health.status !== "green" && `shadow-md ${styles.glow}`
      )}>
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1 min-w-0 pr-3">
            <p className="font-semibold text-sm truncate group-hover:text-accent transition-colors">{build.name}</p>
            {build.client && <p className="text-xs text-muted-foreground truncate">{build.client}</p>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Badge variant="outline" className={cn("text-[10px] flex items-center gap-1", styles.badge)}>
              <Icon className={cn("w-3 h-3", styles.icon)} />
              {health.label}
              {health.count > 0 && ` (${health.count})`}
            </Badge>
            <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-accent transition-colors" />
          </div>
        </div>

        {/* Main progress bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{done}/{total} tasks complete</span>
            <span className="font-medium">{progress}%</span>
          </div>
          <div className="h-3 w-full bg-muted rounded-full overflow-hidden">
            <div
              className={cn("h-full rounded-full transition-all duration-500", styles.bar)}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Task health mini-dots */}
        {total > 0 && (
          <div className="flex gap-1 mt-3 flex-wrap">
            {segments.map((s, i) => (
              <div
                key={i}
                className={cn(
                  "w-2 h-2 rounded-full",
                  s === "done"    && "bg-emerald-400",
                  s === "ok"      && "bg-slate-300",
                  s === "warning" && "bg-amber-400",
                  s === "overdue" && "bg-red-500"
                )}
              />
            ))}
          </div>
        )}

        {/* Phase */}
        {build.current_phase && (
          <p className="text-[10px] text-muted-foreground mt-2 uppercase tracking-wider">
            Phase: {build.current_phase}
          </p>
        )}
      </Card>
    </Link>
  );
}

export default function ShopOverview({ builds, tasks }) {
  // Show all non-archived builds (archived are already excluded upstream)
  const activeBuilds = builds;

  const subtasksOnly = tasks.filter(t => t.task_tier === "subtask" && !t.is_template);
  const totalOverdue = subtasksOnly.filter(t => t.status !== "done" && getTaskHealth(t) === "overdue").length;
  const totalWarning = subtasksOnly.filter(t => t.status !== "done" && getTaskHealth(t) === "warning").length;

  if (activeBuilds.length === 0) return null;

  return (
    <div className="space-y-4">
      {/* Summary banner */}
      {(totalOverdue > 0 || totalWarning > 0) && (
        <div className={cn(
          "flex items-center gap-3 px-4 py-3 rounded-xl border text-sm font-medium",
          totalOverdue > 0
            ? "bg-red-50 border-red-200 text-red-700"
            : "bg-amber-50 border-amber-200 text-amber-700"
        )}>
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {totalOverdue > 0
            ? `${totalOverdue} task${totalOverdue > 1 ? "s are" : " is"} overdue across your builds`
            : `${totalWarning} task${totalWarning > 1 ? "s are" : " is"} due within 3 days`
          }
        </div>
      )}

      {/* Build cards grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {activeBuilds.map(build => (
          <BuildHealthBar key={build.id} build={build} tasks={tasks} />
        ))}
      </div>
    </div>
  );
}