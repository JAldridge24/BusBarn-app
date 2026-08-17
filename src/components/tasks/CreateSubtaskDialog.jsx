import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LayoutTemplate } from "lucide-react";

export default function CreateSubtaskDialog({ open, onClose, onSave, parentTask, templates }) {
  const [title, setTitle] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [checklist, setChecklist] = useState([]);

  const [inheritedPhase, setInheritedPhase] = useState(null);

  const handleTemplateChange = (templateId) => {
    setSelectedTemplateId(templateId);
    if (!templateId || templateId === "none") {
      setChecklist([]);
      setInheritedPhase(null);
      return;
    }
    const tpl = templates.find(t => t.id === templateId);
    if (tpl) {
      setChecklist((tpl.checklist || []).map(item => ({ ...item, done: false })));
      // If the template has a phase, inherit it; otherwise fall back to parent's phase
      setInheritedPhase(tpl.phase || null);
    }
  };

  const handleSave = () => {
    if (!title.trim()) return;
    // If a checklist template with a phase was selected, it strictly governs the phase.
    // Only fall back to parent phase when no template is selected.
    const resolvedPhase = selectedTemplateId && selectedTemplateId !== "none"
      ? (inheritedPhase || parentTask.phase)
      : parentTask.phase;
    onSave({
      title: title.trim(),
      task_tier: "subtask",
      parent_task_id: parentTask.id,
      bus_build_id: parentTask.bus_build_id || "",
      phase: resolvedPhase,
      status: "todo",
      priority: "medium",
      checklist,
    });
    onClose();
    setTitle("");
    setSelectedTemplateId("");
    setChecklist([]);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
         <DialogTitle>Add Sub-Task</DialogTitle>
         {parentTask && (
           <p className="text-sm text-muted-foreground">
             Under: <span className="font-medium text-foreground">{parentTask.title}</span>
           </p>
         )}
        </DialogHeader>

        <div className="space-y-4 py-2">
         <div>
           <Label>Sub-Task Name *</Label>
            <Input
              autoFocus
              placeholder="e.g., Rear Lounge, Galley, Driver Area"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSave()}
            />
          </div>

          {templates.length > 0 && (
            <div>
              <Label>Attach Checklist Template <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Select value={selectedTemplateId || "none"} onValueChange={handleTemplateChange}>
                <SelectTrigger>
                  <div className="flex items-center gap-2">
                    <LayoutTemplate className="w-3.5 h-3.5 text-muted-foreground" />
                    <SelectValue placeholder="No checklist" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No checklist</SelectItem>
                  {templates.map(t => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.title}
                      {t.checklist?.length > 0 && (
                        <span className="text-muted-foreground ml-1">({t.checklist.length} items)</span>
                      )}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {checklist.length > 0 && (
                <p className="text-xs text-emerald-600 mt-1.5">
                  ✓ {checklist.length} checklist items will be attached
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={!title.trim()}>Add Sub-Task</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}