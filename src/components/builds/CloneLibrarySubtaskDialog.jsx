import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { Loader2 } from "lucide-react";

export default function CloneLibrarySubtaskDialog({ open, onClose, parentTask, librarySubtasks, buildId, onSuccess }) {
  const [selectedId, setSelectedId] = useState(null);
  const [isCloning, setIsCloning] = useState(false);

  const selectedSubtask = librarySubtasks.find(s => s.id === selectedId);

  const handleClone = async () => {
    if (!selectedId || !parentTask) return;
    setIsCloning(true);

    try {
      await base44.entities.Task.create({
        title: selectedSubtask.title,
        description: selectedSubtask.description,
        phase: selectedSubtask.phase || parentTask.phase || "general",
        task_tier: "subtask",
        parent_task_id: parentTask.id,
        bus_build_id: buildId,
        checklist: selectedSubtask.checklist || [],
        status: "todo",
        priority: selectedSubtask.priority || "medium",
      });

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
          <DialogTitle>Add Subtask from Library</DialogTitle>
        </DialogHeader>

        <div className="py-4">
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {librarySubtasks.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No library subtasks available</p>
            ) : (
              librarySubtasks.map(subtask => (
                <button
                  key={subtask.id}
                  onClick={() => setSelectedId(subtask.id)}
                  className={`w-full text-left px-4 py-3 rounded-lg border-2 transition-all ${
                    selectedId === subtask.id
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-border/80 hover:bg-accent/5"
                  }`}
                >
                  <div className="font-medium text-sm">{subtask.title}</div>
                  {subtask.description && (
                    <div className="text-xs text-muted-foreground mt-1">{subtask.description}</div>
                  )}
                  {subtask.checklist && subtask.checklist.length > 0 && (
                    <div className="text-xs text-muted-foreground mt-2">
                      {subtask.checklist.length} checklist item{subtask.checklist.length !== 1 ? "s" : ""}
                    </div>
                  )}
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
            Add Subtask
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}