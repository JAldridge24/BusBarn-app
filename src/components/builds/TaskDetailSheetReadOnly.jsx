import { useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { format, parseISO } from "date-fns";

const statusColors = {
  todo: "bg-slate-100 text-slate-700",
  in_progress: "bg-blue-100 text-blue-700",
  review: "bg-amber-100 text-amber-700",
  done: "bg-emerald-100 text-emerald-700",
  redo_required: "bg-red-100 text-red-700",
};

const phaseLabels = {
  electrical: "⚡ Electrical",
  carpentry: "🪚 Carpentry",
  plumbing: "🔧 Plumbing",
  exterior: "🚌 Exterior",
  inspection: "✓ Inspection",
  general: "📋 General",
};

export default function TaskDetailSheetReadOnly({ task, open, onClose, onSave, crewMembers }) {
  const [checklist, setChecklist] = useState(task?.checklist || []);
  const assignee = crewMembers?.find(c => (c.display_name || c.full_name || c.email) === task?.assigned_to);

  const toggleCheckItem = (index) => {
    const newChecklist = [...checklist];
    newChecklist[index] = { ...newChecklist[index], done: !newChecklist[index].done };
    setChecklist(newChecklist);
    
    // Auto-save checklist updates
    onSave({ ...task, checklist: newChecklist });
  };

  const checklistDone = checklist.filter(c => c.done).length;
  const checklistTotal = checklist.length;
  const isRedoRequired = task?.status === "redo_required";

  if (!task) return null;

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent className="overflow-y-auto w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            {task.title}
            {isRedoRequired && (
              <span className="text-xs font-semibold bg-destructive text-destructive-foreground px-2 py-0.5 rounded-full">
                Redo Required
              </span>
            )}
          </SheetTitle>
        </SheetHeader>

        {/* Redo reason banner */}
        {isRedoRequired && task.redo_reason && (
          <div className="mt-4 rounded-lg bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm">
            <p className="text-destructive font-semibold mb-0.5">Redo Reason</p>
            <p className="text-muted-foreground">{task.redo_reason}</p>
          </div>
        )}

        <div className="space-y-5 mt-6">
          {/* Description */}
          {task.description && (
            <div>
              <Label className="text-xs text-muted-foreground font-medium">Description</Label>
              <p className="text-sm mt-2">{task.description}</p>
            </div>
          )}

          {/* Status & Priority (read-only badges) */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs text-muted-foreground font-medium">Status</Label>
              <Badge className={`mt-2 capitalize ${statusColors[task.status] || "bg-slate-100 text-slate-700"}`}>
                {task.status?.replace(/_/g, " ")}
              </Badge>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground font-medium">Priority</Label>
              <Badge variant="outline" className="mt-2 capitalize">{task.priority || "—"}</Badge>
            </div>
          </div>

          {/* Assigned To (read-only) */}
          <div>
            <Label className="text-xs text-muted-foreground font-medium">Assigned To</Label>
            <p className="text-sm mt-2">{task.assigned_to || "Unassigned"}</p>
            {assignee && (
              <p className="text-xs text-muted-foreground">{assignee.role}</p>
            )}
          </div>

          {/* Phase */}
          {task.phase && (
            <div>
              <Label className="text-xs text-muted-foreground font-medium">Phase</Label>
              <Badge variant="outline" className="mt-2">{phaseLabels[task.phase]}</Badge>
            </div>
          )}

          {/* Dates (read-only) */}
          <div className="grid grid-cols-3 gap-3">
            {task.start_date && (
              <div>
                <Label className="text-xs text-muted-foreground font-medium">Start Date</Label>
                <p className="text-sm mt-2">{format(parseISO(task.start_date), "MMM d, yy")}</p>
              </div>
            )}
            {task.end_date && (
              <div>
                <Label className="text-xs text-muted-foreground font-medium">End Date</Label>
                <p className="text-sm mt-2">{format(parseISO(task.end_date), "MMM d, yy")}</p>
              </div>
            )}
            {task.due_date && (
              <div>
                <Label className="text-xs text-muted-foreground font-medium">Due Date</Label>
                <p className="text-sm mt-2">{format(parseISO(task.due_date), "MMM d, yy")}</p>
              </div>
            )}
          </div>

          {/* Checklist — Interactive only for crew */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="text-xs text-muted-foreground font-medium">Checklist</Label>
              {checklistTotal > 0 && (
                <span className="text-xs text-muted-foreground">{checklistDone}/{checklistTotal}</span>
              )}
            </div>
            <div className="space-y-2">
              {checklist.map((item, i) => (
                <div key={i} className="flex items-start gap-2">
                  <Checkbox
                    checked={item.done}
                    onCheckedChange={() => toggleCheckItem(i)}
                    className="mt-0.5"
                  />
                  <div className="flex-1 min-w-0">
                    <span className={`text-sm block ${item.done ? "line-through text-muted-foreground" : ""}`}>
                      {item.text}
                    </span>
                    {item.description && (
                      <span className="text-xs text-muted-foreground block">{item.description}</span>
                    )}
                  </div>
                </div>
              ))}
              {checklistTotal === 0 && (
                <p className="text-xs text-muted-foreground">No checklist items</p>
              )}
            </div>
          </div>

          {/* Photos (read-only) */}
          {(task.photos || []).length > 0 && (
            <div>
              <Label className="text-xs text-muted-foreground font-medium block mb-2">Photos</Label>
              <div className="space-y-2">
                {task.photos.map((photo, i) => {
                  const url = typeof photo === "string" ? photo : photo?.url;
                  const comment = typeof photo === "object" ? photo?.comment : null;
                  return (
                    <div key={i} className="flex gap-2 items-start">
                      <img src={url} alt={`Task photo ${i + 1}`} className="w-16 h-16 object-cover rounded-lg shrink-0" />
                      {comment && <p className="text-xs text-muted-foreground pt-1 leading-snug">{comment}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex gap-2 pt-4 border-t">
            <div className="flex-1" />
            <Button variant="outline" onClick={onClose}>Close</Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}