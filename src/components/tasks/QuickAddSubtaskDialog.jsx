import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function QuickAddSubtaskDialog({ masterParents, templates, open, onClose, onSave }) {
  const [form, setForm] = useState({ 
    title: "", 
    parentTaskId: "", 
    selectedTemplate: null 
  });

  const handleSave = () => {
    if (!form.title.trim()) return;
    
    const selectedTemplate = form.selectedTemplate 
      ? templates.find(t => t.id === form.selectedTemplate)
      : null;

    onSave({
      title: form.title,
      parentTaskId: form.parentTaskId || null,
      checklist: selectedTemplate?.checklist || [],
      phase: selectedTemplate?.phase || null, // let caller fall back to parent/general
    });
    setForm({ title: "", parentTaskId: "", selectedTemplate: null });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create Sub-Task</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <Label>Sub-Task Name *</Label>
            <Input
              autoFocus
              placeholder="e.g., Install Bunk Lighting"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && handleSave()}
            />
          </div>

          <div>
            <Label>Pair with Master Task</Label>
            <Select 
              value={form.parentTaskId || ""} 
              onValueChange={(v) => setForm({ ...form, parentTaskId: v })}
            >
              <SelectTrigger><SelectValue placeholder="Create in General Sub-Tasks" /></SelectTrigger>
              <SelectContent>
                {masterParents.map(parent => (
                  <SelectItem key={parent.id} value={parent.id}>
                    {parent.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-1">Leave empty to create in "General Sub-Tasks"</p>
          </div>

          <div>
            <Label>Attach Checklist (optional)</Label>
            <Select 
              value={form.selectedTemplate || "none"} 
              onValueChange={(v) => setForm({ ...form, selectedTemplate: v === "none" ? null : v })}
            >
              <SelectTrigger><SelectValue placeholder="No checklist" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No checklist</SelectItem>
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
          <Button onClick={handleSave} disabled={!form.title.trim()}>Create Sub-Task</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}