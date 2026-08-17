import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { Loader2 } from "lucide-react";

export default function CloneTaskFromLibraryDialog({ open, onClose, masterTasks, buildId, currentPhase, onSuccess }) {
  const [selectedId, setSelectedId] = useState(null);
  const [isCloning, setIsCloning] = useState(false);

  const selectedTask = masterTasks.find(t => t.id === selectedId);

  const handleClone = async () => {
    if (!selectedId) return;
    setIsCloning(true);

    try {
      // Clone parent task
      const clonedParent = await base44.entities.Task.create({
        title: selectedTask.title,
        description: selectedTask.description,
        phase: selectedTask.phase,
        task_tier: "parent",
        bus_build_id: buildId,
        status: "todo",
        priority: selectedTask.priority || "medium",
      });

      // Clone all subtasks for this parent
      const subtasks = masterTasks.filter(t => t.parent_task_id === selectedTask.id && t.task_tier === "subtask");
      for (const subtask of subtasks) {
        await base44.entities.Task.create({
          title: subtask.title,
          description: subtask.description,
          phase: subtask.phase || selectedTask.phase,
          task_tier: "subtask",
          parent_task_id: clonedParent.id,
          bus_build_id: buildId,
          checklist: subtask.checklist || [],
          status: "todo",
          priority: subtask.priority || "medium",
        });
      }

      onSuccess();
      setSelectedId(null);
      onClose();
    } catch (error) {
      console.error("Clone failed:", error);
    } finally {
      setIsCloning(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Task from Library</DialogTitle>
        </DialogHeader>

        <div className="py-4">
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {masterTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No master tasks available</p>
            ) : (
              masterTasks.map(task => (
                <button
                  key={task.id}
                  onClick={() => setSelectedId(task.id)}
                  className={`w-full text-left px-4 py-3 rounded-lg border-2 transition-all ${
                    selectedId === task.id
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-border/80 hover:bg-accent/5"
                  }`}
                >
                  <div className="font-medium text-sm">{task.title}</div>
                  {task.description && (
                    <div className="text-xs text-muted-foreground mt-1">{task.description}</div>
                  )}
                  <div className="text-xs text-muted-foreground mt-2 capitalize">{task.phase}</div>
                </button>
              ))
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isCloning}>
            Cancel
          </Button>
          <Button onClick={handleClone} disabled={!selectedId || isCloning}>
            {isCloning && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Add to Build
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}