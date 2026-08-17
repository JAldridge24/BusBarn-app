import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plus, Pencil, Trash2, ChevronRight, GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import { PHASE_COLORS } from "@/lib/phaseConfig";

// Returns tinted badge style from PHASE_COLORS (20% opacity bg + solid stroke)
function phaseBadgeStyle(phaseKey) {
  const cfg = PHASE_COLORS[phaseKey] || PHASE_COLORS.general;
  return { backgroundColor: cfg.hex + "33", borderColor: cfg.hex, color: cfg.darkText };
}

export default function MasterTaskCard({ task, subtasks, templates, onEdit, onAddSubtask, onDeleteParent, onUnlinkSubtask, onDeleteSubtask, onEditSubtask, onReorderSubtasks }) {
  const [dragOverId, setDragOverId] = useState(null);
  const [dragId, setDragId] = useState(null);
  // Resolve each subtask's effective phase: use its stored phase if specific,
  // otherwise fall back to the phase of its matched TaskTemplate checklist.
  const resolvedSubtaskPhases = subtasks.map(sub => {
    if (sub.phase && sub.phase !== "general") return sub.phase;
    // Try to find the template that matches this subtask's checklist
    const matched = templates?.find(t =>
      t.checklist?.length > 0 &&
      sub.checklist?.length > 0 &&
      t.checklist.length === sub.checklist.length &&
      t.checklist.every((item, i) => item.text === sub.checklist[i]?.text)
    );
    return matched?.phase && matched.phase !== "general" ? matched.phase : null;
  }).filter(Boolean);

  const specificPhases = [...new Set(resolvedSubtaskPhases)];

  let displayPhases;
  if (specificPhases.length > 0) {
    displayPhases = specificPhases;
  } else if (task.phase && task.phase !== "general") {
    displayPhases = [task.phase];
  } else {
    displayPhases = task.phase ? [task.phase] : [];
  }

  return (
    <Card className="p-5 border-0 shadow-sm flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-sm leading-tight flex-1 min-w-0">{task.title}</h3>
        <div className="flex gap-1 shrink-0">
          <Button variant="ghost" size="icon" className="w-7 h-7 text-muted-foreground hover:text-foreground" onClick={onEdit}>
            <Pencil className="w-3.5 h-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="w-7 h-7 text-muted-foreground hover:text-destructive" onClick={onDeleteParent}>
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Phase tags */}
      {displayPhases.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {displayPhases.map(p => {
            const cfg = PHASE_COLORS[p];
            if (!cfg) return null;
            return (
              <Badge key={p} variant="outline" className="text-[10px] font-semibold" style={phaseBadgeStyle(p)}>
                {cfg.label}
              </Badge>
            );
          })}
        </div>
      )}

      {/* Subtasks list */}
      {subtasks.length > 0 ? (
        <div className="space-y-2 border-t pt-3">
          <div className="text-xs text-muted-foreground font-semibold mb-2">
            Sub-steps ({subtasks.length})
          </div>
          <div className="space-y-1.5">
            {subtasks.map(sub => (
              <div
                key={sub.id}
                draggable
                onDragStart={(e) => {
                  setDragId(sub.id);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  setDragOverId(sub.id);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!dragId || dragId === sub.id) { setDragId(null); setDragOverId(null); return; }
                  const reordered = [...subtasks];
                  const fromIdx = reordered.findIndex(s => s.id === dragId);
                  const toIdx = reordered.findIndex(s => s.id === sub.id);
                  const [moved] = reordered.splice(fromIdx, 1);
                  reordered.splice(toIdx, 0, moved);
                  onReorderSubtasks?.(reordered);
                  setDragId(null);
                  setDragOverId(null);
                }}
                onDragEnd={() => { setDragId(null); setDragOverId(null); }}
                className={cn(
                  "flex items-start gap-2 text-xs group rounded px-1 py-0.5 transition-colors",
                  dragOverId === sub.id && dragId !== sub.id && "border-t-2 border-primary/60",
                  dragId === sub.id && "opacity-40"
                )}
              >
                <GripVertical className="w-3.5 h-3.5 text-muted-foreground/40 shrink-0 mt-0.5 cursor-grab" />
                <div className="flex-1 min-w-0">
                  <p className="text-foreground font-medium">{sub.title}</p>
                  {sub.checklist && sub.checklist.length > 0 && (
                    <p className="text-[10px] text-muted-foreground">
                      {sub.checklist.length} item{sub.checklist.length !== 1 ? "s" : ""}
                    </p>
                  )}
                </div>
                <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  <button onClick={() => onEditSubtask(sub)} title="Edit sub-task">
                    <Pencil className="w-3 h-3 text-muted-foreground hover:text-foreground" />
                  </button>
                  <button onClick={() => onUnlinkSubtask(sub.id)} title="Unlink from Master Task">
                    <Trash2 className="w-3 h-3 text-destructive" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="text-xs text-muted-foreground italic">No sub-steps yet</div>
      )}

      {/* Add Subtask button */}
      <button
        onClick={onAddSubtask}
        className="mt-1 w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-border hover:border-accent hover:text-accent transition-colors text-sm text-muted-foreground hover:text-accent"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>Add Sub-step</span>
      </button>
    </Card>
  );
}