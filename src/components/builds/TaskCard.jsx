import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CheckCircle2, Circle, Clock, AlertTriangle, ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { PHASE_COLORS } from "@/lib/phaseConfig";

const statusConfig = {
  todo:         { label: "To Do",          icon: Circle,       iconColor: "text-muted-foreground", badgeClass: "bg-secondary text-secondary-foreground border-0" },
  in_progress:  { label: "In Progress",    icon: Clock,        iconColor: "text-blue-500",         badgeClass: "bg-blue-500 text-white border-0" },
  review:       { label: "Review Required",icon: AlertTriangle, iconColor: "text-amber-500",       badgeClass: "bg-amber-400 text-white border-0" },
  done:         { label: "✓ Done",         icon: CheckCircle2, iconColor: "text-emerald-600",      badgeClass: "bg-emerald-600 text-white border-0" },
  redo_required:{ label: "Redo",           icon: AlertTriangle, iconColor: "text-destructive",     badgeClass: "bg-red-500 text-white border-0" },
};

const priorityConfig = {
  low: "bg-secondary text-secondary-foreground",
  medium: "bg-blue-100 text-blue-700",
  high: "bg-amber-100 text-amber-700",
  urgent: "bg-red-100 text-red-700",
};

export default function TaskCard({ task, onClick, isReadOnly = false }) {
  const checklistDone = task.checklist?.filter(c => c.done).length || 0;
  const checklistTotal = task.checklist?.length || 0;

  // If all checklist items are checked but status isn't done yet, show review badge
  const effectiveStatus = (checklistTotal > 0 && checklistDone === checklistTotal && task.status !== "done")
    ? "review"
    : (task.status || "todo");

  const status = statusConfig[effectiveStatus] || statusConfig.todo;
  const StatusIcon = status.icon;

  return (
    <Card
      onClick={() => onClick(task)}
      className={cn(
        "p-4 shadow-sm hover:shadow-md transition-all cursor-pointer group border",
        effectiveStatus === "todo" && "bg-slate-50 border-slate-200",
        effectiveStatus === "in_progress" && "border-0",
        effectiveStatus === "review" && "border-amber-300 bg-amber-50/40 border-0",
        effectiveStatus === "done" && "opacity-60 border-0",
        effectiveStatus === "redo_required" && "border-red-400 bg-red-50 animate-pulse",
        isReadOnly && "cursor-default"
      )}
    >
      <div className="flex items-start gap-3">
        <button className="mt-0.5 shrink-0">
          <StatusIcon className={cn("w-5 h-5", status.iconColor)} />
        </button>
        <div className="flex-1 min-w-0">
          <h4 className={cn(
            "font-medium text-sm group-hover:text-accent transition-colors",
            task.status === "done" && "line-through opacity-70",
            task.status === "redo_required" && "text-red-700"
          )}>
            {task.status === "done" ? "✓ " : ""}{task.title}
          </h4>
          {task.status === "redo_required" && task.redo_reason ? (
            <p className="text-xs text-red-600 mt-1 line-clamp-2 font-medium">{task.redo_reason}</p>
          ) : task.description && task.status !== "redo_required" ? (
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{task.description}</p>
          ) : null}
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <Badge className={cn("text-[10px] py-0 font-semibold", status.badgeClass)}>
              {status.label}
            </Badge>
            {task.phase && (
               <Badge className={cn("text-[10px] py-0 font-semibold", PHASE_COLORS[task.phase].badge)}>
                 {task.phase}
               </Badge>
             )}
            <Badge variant="outline" className={cn("text-[10px] py-0", priorityConfig[task.priority])}>
              {task.priority}
            </Badge>
            {checklistTotal > 0 && (
              <span className="text-[10px] text-muted-foreground">
                ✓ {checklistDone}/{checklistTotal}
              </span>
            )}
            {task.photos?.length > 0 && (
              <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                <ImageIcon className="w-3 h-3" /> {task.photos.length}
              </span>
            )}
          </div>
        </div>
        {task.assigned_to && (
          <Avatar className="w-7 h-7 shrink-0">
            <AvatarFallback className="text-[10px] bg-primary text-primary-foreground">
              {task.assigned_to.split(" ").map(n => n[0]).join("").slice(0, 2)}
            </AvatarFallback>
          </Avatar>
        )}
      </div>
    </Card>
  );
}