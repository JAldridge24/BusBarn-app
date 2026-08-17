import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function QuickAddTaskDialog({ open, onClose, onSave, builds, templates }) {
  const [title, setTitle] = useState("");
  const [busBuildId, setBusBuildId] = useState("");
  const [templateId, setTemplateId] = useState("");

  const handleSave = () => {
    if (!title.trim() || !busBuildId) return;
    const selectedBuild = builds.find(b => b.id === busBuildId);
    const selectedTemplate = templates.find(t => t.id === templateId);

    const checklist = selectedTemplate
      ? (selectedTemplate.checklist || []).map(item => ({ ...item, done: false }))
      : [];

    onSave({
      title: title.trim(),
      bus_build_id: busBuildId,
      phase: selectedBuild?.current_phase || "electrical",
      status: "todo",
      priority: "medium",
      checklist,
    });

    // reset
    setTitle("");
    setBusBuildId("");
    setTemplateId("");
    onClose();
  };

  const activeBuilds = builds.filter(b => !b.archived);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Quick Add Task</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <Label>Task Name *</Label>
            <Input
              autoFocus
              placeholder="e.g., Wire main panel"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSave()}
            />
          </div>

          <div>
            <Label>Bus Build *</Label>
            <Select value={busBuildId} onValueChange={setBusBuildId}>
              <SelectTrigger>
                <SelectValue placeholder="Select a build" />
              </SelectTrigger>
              <SelectContent>
                {activeBuilds.map(b => (
                  <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Attach Checklist <span className="text-muted-foreground font-normal">(optional)</span></Label>
            <Select value={templateId} onValueChange={setTemplateId}>
              <SelectTrigger>
                <SelectValue placeholder="No checklist" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={null}>No checklist</SelectItem>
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
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={!title.trim() || !busBuildId}>
            Create Task
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}