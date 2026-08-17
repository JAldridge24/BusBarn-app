import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LayoutTemplate } from "lucide-react";
import { PHASE_ORDER, PHASE_COLORS } from "@/lib/phaseConfig";

export default function EditSubtaskDialog({ open, onClose, subtask, masterParents, templates, onSave }) {
  const [title, setTitle] = useState("");
  const [parentTaskId, setParentTaskId] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [checklist, setChecklist] = useState([]);
  const [phase, setPhase] = useState("general");

  useEffect(() => {
    if (subtask) {
      setTitle(subtask.title || "");
      setParentTaskId(subtask.parent_task_id || "none");
      setPhase(subtask.phase || "general");
      // Try to detect current checklist template match
      const matchedTemplate = templates.find(t =>
        t.checklist && subtask.checklist &&
        t.checklist.length === subtask.checklist.length &&
        t.checklist.every((item, i) => item.text === subtask.checklist[i]?.text)
      );
      setSelectedTemplateId(matchedTemplate?.id || "none");
      setChecklist(subtask.checklist || []);
    }
  }, [subtask, templates]);

  const handleTemplateChange = (templateId) => {
    setSelectedTemplateId(templateId);
    if (!templateId || templateId === "none") {
      setChecklist([]);
      return;
    }
    const tpl = templates.find(t => t.id === templateId);
    if (tpl) {
      setChecklist((tpl.checklist || []).map(item => ({ ...item, done: false })));
      // Auto-adopt the template's phase
      if (tpl.phase && tpl.phase !== "general") setPhase(tpl.phase);
    }
  };

  const handleSave = () => {
    if (!title.trim()) return;
    onSave({
      id: subtask.id,
      title: title.trim(),
      parent_task_id: parentTaskId === "none" ? "" : parentTaskId,
      checklist,
      phase,
    });
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Sub-Task</DialogTitle>
          <p className="text-xs text-muted-foreground">Changes apply to the library only — active bus builds are unaffected.</p>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <Label>Sub-Task Name *</Label>
            <Input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSave()}
            />
          </div>

          <div>
            <Label>Link to Master Task <span className="text-muted-foreground font-normal">(optional)</span></Label>
            <Select value={parentTaskId || "none"} onValueChange={setParentTaskId}>
              <SelectTrigger>
                <SelectValue placeholder="No master task" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No master task</SelectItem>
                {masterParents.map(p => (
                  <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Phase *</Label>
            <Select value={phase} onValueChange={setPhase}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {PHASE_ORDER.map(p => (
                  <SelectItem key={p} value={p}>{PHASE_COLORS[p]?.label || p}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Master Checklist <span className="text-muted-foreground font-normal">(optional)</span></Label>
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
              <p className="text-xs text-emerald-600 mt-1.5">✓ {checklist.length} checklist items attached</p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={!title.trim()}>Save Changes</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}