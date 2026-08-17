import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const PHASES = [
  { value: "general", label: "General" },
  { value: "electrical", label: "Electrical" },
  { value: "carpentry", label: "Carpentry" },
  { value: "plumbing", label: "Plumbing" },
  { value: "finishing", label: "Finishing" },
  { value: "inspection", label: "Inspection" },
];

export default function CreateParentTaskDialog({ open, onClose, onSave, builds, defaultBuildId, defaultPhase }) {
  const [form, setForm] = useState({
    title: "",
    description: "",
    bus_build_id: defaultBuildId || "",
    phase: defaultPhase || "electrical",
    status: "todo",
    priority: "medium",
  });

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  const handleSave = () => {
    if (!form.title.trim()) return;
    // bus_build_id is optional — save without it for blueprints
    const payload = { ...form, task_tier: "parent" };
    if (!payload.bus_build_id) delete payload.bus_build_id;
    onSave(payload);
    onClose();
    setForm({ title: "", description: "", bus_build_id: defaultBuildId || "", phase: defaultPhase || "electrical", status: "todo", priority: "medium" });
  };

  const activeBuilds = builds.filter(b => !b.archived);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create Parent Task</DialogTitle>
          <p className="text-sm text-muted-foreground">Blueprint category like 'Wiring' or 'Cabinetry' — assign to a build later</p>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <Label>Category Name *</Label>
            <Input
              autoFocus
              placeholder="e.g., Wiring, Cabinetry, Solar"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSave()}
            />
          </div>

          <div>
            <Label>Description <span className="text-muted-foreground font-normal">(optional)</span></Label>
            <Textarea
              placeholder="Scope of work..."
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              className="h-16 text-sm"
            />
          </div>

          <div>
            <Label>Phase</Label>
            <Select value={form.phase} onValueChange={(v) => set("phase", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {PHASES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {!defaultBuildId && (
            <div>
              <Label>Assign to Bus Build <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Select value={form.bus_build_id || "none"} onValueChange={(v) => set("bus_build_id", v === "none" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Leave unassigned (blueprint)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Leave unassigned (blueprint)</SelectItem>
                  {activeBuilds.map(b => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={!form.title.trim()}>Create Task</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}