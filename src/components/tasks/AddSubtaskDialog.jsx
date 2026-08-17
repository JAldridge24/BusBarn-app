import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PHASE_ORDER, PHASE_COLORS } from "@/lib/phaseConfig";

export default function AddSubtaskDialog({ parentTask, templates, open, onClose, onSave }) {
  const [form, setForm] = useState({ title: "", selectedTemplate: null, phase: parentTask?.phase || "general" });

  const handleTemplateSelect = (templateId) => {
    if (!templateId || templateId === "none") {
      setForm({ ...form, selectedTemplate: null });
      return;
    }
    const tpl = templates.find(t => t.id === templateId);
    setForm({
      ...form,
      selectedTemplate: templateId,
      // Auto-adopt the template's phase if it has one
      phase: tpl?.phase && tpl.phase !== "general" ? tpl.phase : form.phase,
    });
  };

  const handleSave = () => {
    if (!form.title.trim()) return;
    const selectedTemplate = form.selectedTemplate
      ? templates.find(t => t.id === form.selectedTemplate)
      : null;
    onSave({
      title: form.title,
      checklist: selectedTemplate?.checklist || [],
      phase: form.phase,
    });
    setForm({ title: "", selectedTemplate: null, phase: parentTask?.phase || "general" });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Sub-step to "{parentTask?.title}"</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <Label>Sub-step Name *</Label>
            <Input
              autoFocus
              placeholder="e.g., Roof Rack Assembly"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && handleSave()}
            />
          </div>

          <div>
            <Label>Phase *</Label>
            <Select value={form.phase} onValueChange={(v) => setForm({ ...form, phase: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {PHASE_ORDER.map(p => (
                  <SelectItem key={p} value={p}>{PHASE_COLORS[p]?.label || p}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Attach Checklist Template (optional)</Label>
            <Select 
              value={form.selectedTemplate || "none"} 
              onValueChange={handleTemplateSelect}
            >
              <SelectTrigger><SelectValue placeholder="No template" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No template</SelectItem>
                {templates.map(t => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={!form.title.trim()}>Add Sub-step</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}