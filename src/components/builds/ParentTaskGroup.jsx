import { useState } from "react";
import { ChevronDown, ChevronRight, Plus, Pencil, Trash2, Zap, Hammer, Droplets, Paintbrush, Search, Clipboard, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { PHASE_COLORS } from "@/lib/phaseConfig";
import TaskCard from "./TaskCard";

const statusBadgeConfig = {
  todo:         { className: "bg-secondary text-secondary-foreground border-0", label: "To Do" },
  in_progress:  { className: "bg-blue-500 text-white border-0", label: "In Progress" },
  review:       { className: "bg-amber-400 text-white border-0", label: "Review Required" },
  done:         { className: "bg-emerald-600 text-white border-0", label: "✓ Done" },
  redo_required:{ className: "bg-red-500 text-white border-0", label: "Redo" },
};

// Pill config for status count badges
const statusPillConfig = {
  done:         { pill: "bg-emerald-600 text-white" },
  in_progress:  { pill: "bg-blue-500 text-white" },
  review:       { pill: "bg-amber-400 text-white" },
  redo_required:{ pill: "bg-red-500 text-white" },
  todo:         { pill: "bg-slate-300 text-slate-700" },
};

// Derive the roll-up status from subtask states
function getRollupStatus(subtasks) {
  if (subtasks.length === 0) return "todo";
  const statuses = subtasks.map(s => s.status || "todo");
  if (statuses.every(s => s === "done")) return "done";
  if (statuses.some(s => s === "redo_required")) return "redo_required";
  if (statuses.some(s => s === "review" || s === "in_progress")) return "in_progress";
  return "todo";
}

// Count subtasks per status
function getStatusCounts(subtasks) {
  const counts = {};
  subtasks.forEach(s => {
    const st = s.status || "todo";
    counts[st] = (counts[st] || 0) + 1;
  });
  return counts;
}

const phaseIconConfig = {
  general:    { icon: Clipboard   },
  electrical: { icon: Zap        },
  carpentry:  { icon: Hammer     },
  plumbing:   { icon: Droplets   },
  finishing:  { icon: Paintbrush },
  exterior:   { icon: Globe      },
  inspection: { icon: Search     },
};

export default function ParentTaskGroup({ parentTask, subtasks, onEditParent, onDeleteParent, onAddSubtask, onEditSubtask, onAddLibrarySubtask, isReadOnly = false }) {
  const [expanded, setExpanded] = useState(false);

  const doneCount = subtasks.filter(s => s.status === "done").length;
  const totalCount = subtasks.length;

  // Roll-up status driven entirely by subtask states
  const rollupStatus = totalCount > 0 ? getRollupStatus(subtasks) : (parentTask.status || "todo");
  const statusCounts = getStatusCounts(subtasks);

  // Order pills: redo → review → in_progress → done → todo
  const pillOrder = ["redo_required", "review", "in_progress", "done", "todo"];

  const phaseColor = PHASE_COLORS[parentTask.phase] || PHASE_COLORS.general;
  const phaseIcon = phaseIconConfig[parentTask.phase];
  const PhaseIcon = phaseIcon?.icon;

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm">
      {/* Parent header */}
      <div
        className="flex items-center gap-3 px-4 py-3 bg-muted/40 cursor-pointer select-none hover:bg-muted/60 transition-colors"
        onClick={() => setExpanded(v => !v)}
      >
        {PhaseIcon && (
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border-2"
            style={{ backgroundColor: phaseColor.hex + "20", borderColor: phaseColor.hex }}
          >
            <PhaseIcon className="w-4 h-4" style={{ color: phaseColor.darkText }} strokeWidth={2.5} />
          </div>
        )}

        <button className="shrink-0 text-muted-foreground hover:text-foreground">
          {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-sm">{parentTask.title}</h3>
            {/* Roll-up status badge */}
            {(() => {
              const cfg = statusBadgeConfig[rollupStatus] || statusBadgeConfig.todo;
              return (
                <Badge className={cn("text-[10px] py-0 font-semibold", cfg.className)}>
                  {cfg.label}
                </Badge>
              );
            })()}
            {/* Status count pills */}
            {totalCount > 0 && (
              <div className="flex items-center gap-1">
                {pillOrder.map(st =>
                  statusCounts[st] ? (
                    <span
                      key={st}
                      className={cn("inline-flex items-center justify-center rounded-full text-[10px] font-bold w-5 h-5 shrink-0", statusPillConfig[st]?.pill)}
                      title={st.replace("_", " ")}
                    >
                      {statusCounts[st]}
                    </span>
                  ) : null
                )}
              </div>
            )}
          </div>
          {(parentTask.start_date || parentTask.end_date) && (
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {parentTask.start_date} {parentTask.end_date ? `→ ${parentTask.end_date}` : ""}
            </p>
          )}
        </div>

        {!isReadOnly && (
          <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
            <Button variant="ghost" size="icon" className="w-7 h-7 text-muted-foreground hover:text-foreground" onClick={() => onEditParent(parentTask)}>
              <Pencil className="w-3.5 h-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="w-7 h-7 text-muted-foreground hover:text-destructive" onClick={() => onDeleteParent(parentTask.id)}>
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline" className="h-7 text-xs gap-1 ml-1">
                  <Plus className="w-3 h-3" />
                  Add Sub-Task
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onAddSubtask(parentTask)}>
                  New Sub-Task
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onAddLibrarySubtask(parentTask)}>
                  Add from Library
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {/* Subtasks */}
      {expanded && (
        <div className="p-3 pl-8 space-y-2 border-t border-border/50">
          {subtasks.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">No subtasks yet — add one above.</p>
          ) : (
            subtasks.map(sub => (
              <TaskCard key={sub.id} task={sub} onClick={onEditSubtask} isReadOnly={isReadOnly} />
            ))
          )}
        </div>
      )}
    </div>
  );
}