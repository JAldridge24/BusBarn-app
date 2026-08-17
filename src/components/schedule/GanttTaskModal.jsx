import { useState, useEffect } from "react";
import { getUserDisplayName } from "@/lib/userHelpers";
import { format, parseISO, differenceInDays, addDays, isValid } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CrewMultiSelect from "@/components/ui/CrewMultiSelect";

const STATUS_OPTIONS = ["todo", "in_progress", "review", "done", "redo_required"];
const PHASE_OPTIONS = ["general", "electrical", "carpentry", "plumbing", "finishing", "inspection"];

export default function GanttTaskModal({ task, open, onClose, onSave, onDelete, builds, crew, allTasks = [], onUpdateTask }) {
  const [form, setForm] = useState({});

  useEffect(() => {
    if (task) {
      setForm({
        title: task.title || "",
        start_date: task.start_date || "",
        end_date: task.end_date || "",
        status: task.status || "todo",
        phase: task.phase || "general",
        bus_build_id: task.bus_build_id || "",
        assigned_to: task.assigned_to || "",
        description: task.description || "",
        depends_on_id: task.depends_on_id || "",
      });
    }
  }, [task]);

  // Tasks in the same build (excluding self) for the prerequisite dropdown
  const prerequisiteOptions = allTasks.filter(t => t.id !== task?.id && t.bus_build_id === (form.bus_build_id || task?.bus_build_id));

  if (!task) return null;

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  const handleSave = () => {
    // For parent tasks: if start_date changed, cascade the delta to all subtasks
    if (task.task_tier === "parent" && onUpdateTask) {
      const oldStart = task.start_date ? parseISO(task.start_date) : null;
      const newStart = form.start_date ? parseISO(form.start_date) : null;
      const newEnd = form.end_date ? parseISO(form.end_date) : null;

      if (oldStart && newStart && isValid(oldStart) && isValid(newStart)) {
        const deltaDays = differenceInDays(newStart, oldStart);

        if (deltaDays !== 0) {
          // Shift all subtasks by the same delta; clamp to new parent end if set
          const subtasks = allTasks.filter(t => t.task_tier === "subtask" && t.parent_task_id === task.id && t.start_date);
          subtasks.forEach(sub => {
            const sStart = parseISO(sub.start_date);
            const sEnd = sub.end_date ? parseISO(sub.end_date) : addDays(sStart, 1);
            const duration = differenceInDays(sEnd, sStart);
            let newSubStart = addDays(sStart, deltaDays);
            let newSubEnd = addDays(newSubStart, duration);
            // Clamp to new parent end boundary if present
            if (newEnd && isValid(newEnd) && newSubEnd > newEnd) {
              newSubEnd = newEnd;
              newSubStart = addDays(newSubEnd, -duration);
            }
            onUpdateTask(sub.id, {
              start_date: format(newSubStart, "yyyy-MM-dd"),
              end_date: format(newSubEnd, "yyyy-MM-dd"),
            });
          });
        } else if (newEnd && task.end_date) {
          // start_date unchanged, but end_date was extended/shortened — clamp subtasks that overflow
          const oldEnd = parseISO(task.end_date);
          if (isValid(oldEnd) && isValid(newEnd) && newEnd < oldEnd) {
            const subtasks = allTasks.filter(t => t.task_tier === "subtask" && t.parent_task_id === task.id && t.start_date);
            subtasks.forEach(sub => {
              const sStart = parseISO(sub.start_date);
              const sEnd = sub.end_date ? parseISO(sub.end_date) : addDays(sStart, 1);
              if (sEnd > newEnd) {
                const duration = differenceInDays(sEnd, sStart);
                const clampedEnd = newEnd;
                const clampedStart = addDays(clampedEnd, -duration);
                onUpdateTask(sub.id, {
                  start_date: format(clampedStart, "yyyy-MM-dd"),
                  end_date: format(clampedEnd, "yyyy-MM-dd"),
                });
              }
            });
          }
        }
      }
    }

    // Deep move: if build changed on a parent task, also move all subtasks
    if (task.task_tier === "parent" && form.bus_build_id !== task.bus_build_id && onUpdateTask) {
      const subtasks = allTasks.filter(t => t.task_tier === "subtask" && t.parent_task_id === task.id);
      subtasks.forEach(sub => {
        onUpdateTask(sub.id, { bus_build_id: form.bus_build_id });
      });
    }

    onSave(task.id, form);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold truncate">{task.title}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-1">
          {/* Title */}
          <div className="space-y-1">
            <Label className="text-xs">Title</Label>
            <Input value={form.title} onChange={e => set("title", e.target.value)} className="h-8 text-sm" />
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Start Date</Label>
              <Input type="date" value={form.start_date} onChange={e => set("start_date", e.target.value)} className="h-8 text-sm" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">End Date</Label>
              <Input type="date" value={form.end_date} onChange={e => set("end_date", e.target.value)} className="h-8 text-sm" />
            </div>
          </div>

          {/* Status & Phase */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Status</Label>
              <Select value={form.status} onValueChange={v => set("status", v)}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map(s => (
                    <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Phase</Label>
              <div className="h-8 flex items-center px-3 rounded-md border border-input bg-muted text-sm capitalize text-muted-foreground cursor-not-allowed select-none">
                {form.phase || "—"}
              </div>
              <p className="text-[10px] text-muted-foreground">Phase must be edited in the Template Library.</p>
            </div>
          </div>

          {/* Build Assignment */}
          <div className="space-y-1">
            <Label className="text-xs">Bus Build</Label>
            <Select value={form.bus_build_id} onValueChange={v => set("bus_build_id", v)}>
              <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Unassigned" /></SelectTrigger>
              <SelectContent>
                {builds.map(b => (
                  <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {task.task_tier === "parent" && form.bus_build_id !== task.bus_build_id && (
              <p className="text-[11px] text-amber-600 font-medium">
                ⚠ Saving will relocate this task and all its sub-tasks to the selected build.
              </p>
            )}
          </div>

          {/* Crew Assignment — subtasks only */}
          {task.task_tier !== "parent" && (
            <div className="space-y-1">
              <Label className="text-xs">Crew Assignment</Label>
              <CrewMultiSelect
                crew={crew}
                value={form.assigned_to}
                onChange={v => set("assigned_to", v)}
              />
            </div>
          )}

          {/* Prerequisite / Dependency */}
          <div className="space-y-1">
            <Label className="text-xs">Pre-requisite Task (Finish-to-Start)</Label>
            <Select
              value={form.depends_on_id || "__none__"}
              onValueChange={v => set("depends_on_id", v === "__none__" ? "" : v)}
            >
              <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="No prerequisite" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">None</SelectItem>
                {prerequisiteOptions.map(t => (
                  <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Description */}
          <div className="space-y-1">
            <Label className="text-xs">Notes</Label>
            <textarea
              value={form.description}
              onChange={e => set("description", e.target.value)}
              rows={2}
              placeholder="Optional notes…"
              className="w-full rounded-md border border-input bg-transparent px-3 py-1.5 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
            />
          </div>
        </div>

        <DialogFooter className="flex-row justify-between gap-2 pt-2">
          <Button variant="destructive" size="sm" onClick={() => { onDelete(task.id); onClose(); }}>
            Delete
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
            <Button size="sm" onClick={handleSave}>Save Changes</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}