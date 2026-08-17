import { useState, useRef } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Camera, X, Loader2, LayoutTemplate, RotateCcw } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PHASE_COLORS } from "@/lib/phaseConfig";
import TemplatePicker from "@/components/templates/TemplatePicker";
import RedoDialog from "@/components/builds/RedoDialog";

export default function TaskDetailSheet({ task, open, onClose, onSave, onDelete, crewMembers }) {
  const [form, setForm] = useState(task || {});
  const [newCheckItem, setNewCheckItem] = useState("");
  const [uploading, setUploading] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [showRedo, setShowRedo] = useState(false);
  const fileRef = useRef();
  const queryClient = useQueryClient();

  const { data: templates = [] } = useQuery({
    queryKey: ["templates"],
    queryFn: () => base44.entities.TaskTemplate.list(),
  });

  // All tasks for the same build — for "Depends On" picker
  const { data: allTasks = [] } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => base44.entities.Task.list(),
  });
  const siblingTasks = allTasks.filter(t => t.bus_build_id === (task?.bus_build_id || form.bus_build_id) && t.id !== task?.id);

  const applyTemplate = (template) => {
    setForm(f => ({
      ...f,
      title: f.title || template.title,
      description: f.description || template.description || "",
      phase: template.phase || f.phase,
      priority: template.priority || f.priority,
      checklist: (template.checklist || []).map(item => ({ ...item, done: false })),
    }));
  };

  const handleSave = () => {
    onSave(form);
    onClose();
  };

  const toggleCheckItem = (index) => {
    const newChecklist = [...(form.checklist || [])];
    newChecklist[index] = { ...newChecklist[index], done: !newChecklist[index].done };
    setForm({ ...form, checklist: newChecklist });
  };

  const addCheckItem = () => {
    if (!newCheckItem.trim()) return;
    setForm({
      ...form,
      checklist: [...(form.checklist || []), { text: newCheckItem, done: false }],
    });
    setNewCheckItem("");
  };

  const removeCheckItem = (index) => {
    setForm({
      ...form,
      checklist: (form.checklist || []).filter((_, i) => i !== index),
    });
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    setForm({ ...form, photos: [...(form.photos || []), file_url] });
    setUploading(false);
    toast.success("Photo uploaded");
  };

  const removePhoto = (index) => {
    setForm({
      ...form,
      photos: (form.photos || []).filter((_, i) => i !== index),
    });
  };

  const checklistDone = (form.checklist || []).filter(c => c.done).length;
  const checklistTotal = (form.checklist || []).length;
  const isRedoRequired = form.status === "redo_required";
  const dependsOnTask = siblingTasks.find(t => t.id === form.depends_on_id);

  return (
    <>
      <Sheet open={open} onOpenChange={onClose}>
        <SheetContent className="overflow-y-auto w-full sm:max-w-lg">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2 flex-wrap">
              <span>{task?.id ? "Edit Task" : "New Task"}</span>
              {form.phase && (
                <Badge className={cn("text-[10px] py-0 font-semibold", PHASE_COLORS[form.phase].badge)}>
                  {form.phase}
                </Badge>
              )}
              {isRedoRequired && (
                <span className="text-xs font-semibold bg-destructive text-destructive-foreground px-2 py-0.5 rounded-full">
                  Redo Required
                </span>
              )}
            </SheetTitle>
          </SheetHeader>

          {/* Parent task info banner — status is read-only, driven by subtasks */}
          {task?.task_tier === "parent" && (
            <div className="mt-4 rounded-lg bg-muted border border-border px-4 py-3 text-sm text-muted-foreground">
              <p className="font-semibold text-foreground text-xs mb-0.5">Master Task (Header)</p>
              <p className="text-xs">Status is automatically determined by its sub-tasks and cannot be set manually.</p>
            </div>
          )}

          {/* Redo reason banner */}
          {isRedoRequired && form.redo_reason && (
            <div className="mt-4 rounded-lg bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm">
              <p className="text-destructive font-semibold mb-0.5">Redo Reason</p>
              <p className="text-muted-foreground">{form.redo_reason}</p>
            </div>
          )}

          <div className="space-y-5 mt-6">

            {/* Template picker button */}
            {templates.length > 0 && (
              <button
                onClick={() => setShowPicker(true)}
                className="w-full flex items-center gap-2.5 px-4 py-3 rounded-xl border-2 border-dashed border-border hover:border-accent hover:bg-accent/5 transition-all text-sm text-muted-foreground hover:text-accent"
              >
                <LayoutTemplate className="w-4 h-4 shrink-0" />
                <span>Use a template to pre-fill this task...</span>
              </button>
            )}

            <div>
              <Label>Title</Label>
              <Input
                value={form.title || ""}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Wire main panel"
              />
            </div>

            <div>
              <Label>Description</Label>
              <Textarea
                value={form.description || ""}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Task details..."
                className="h-20"
              />
            </div>

            <div className={cn("grid gap-3", task?.task_tier === "parent" ? "grid-cols-1" : "grid-cols-2")}>
              {task?.task_tier !== "parent" && (
                <div>
                  <Label>Status</Label>
                  <Select value={form.status || "todo"} onValueChange={(v) => setForm({ ...form, status: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todo">To Do</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="review">Review</SelectItem>
                      <SelectItem value="done">Done</SelectItem>
                      <SelectItem value="redo_required">Redo Required</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div>
                <Label>Priority</Label>
                <Select value={form.priority || "medium"} onValueChange={(v) => setForm({ ...form, priority: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label>Assigned To</Label>
              <Select value={form.assigned_to || ""} onValueChange={(v) => setForm({ ...form, assigned_to: v })}>
                <SelectTrigger><SelectValue placeholder="Select user" /></SelectTrigger>
                <SelectContent>
                  {crewMembers.map(c => {
                    const name = c.display_name || c.full_name || c.email || "";
                    return <SelectItem key={c.id} value={name}>{name}</SelectItem>;
                  })}
                </SelectContent>
              </Select>
            </div>

            {/* Depends On */}
            {siblingTasks.length > 0 && (
              <div>
                <Label>Depends On</Label>
                <Select
                  value={form.depends_on_id || "none"}
                  onValueChange={(v) => setForm({ ...form, depends_on_id: v === "none" ? "" : v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="No dependency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No dependency</SelectItem>
                    {siblingTasks.map(t => (
                      <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {dependsOnTask && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Blocked until <span className="font-medium text-foreground">"{dependsOnTask.title}"</span> is done
                    {dependsOnTask.status === "done" && <span className="text-emerald-600 ml-1">✓ completed</span>}
                    {dependsOnTask.status === "redo_required" && <span className="text-destructive ml-1">⚠ redo required</span>}
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Start Date</Label>
                <Input
                  type="date"
                  value={form.start_date || ""}
                  onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                />
              </div>
              <div>
                <Label>End Date</Label>
                <Input
                  type="date"
                  value={form.end_date || ""}
                  onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                />
              </div>
              <div>
                <Label>Due Date</Label>
                <Input
                  type="date"
                  value={form.due_date || ""}
                  onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                />
              </div>
            </div>

            {/* Checklist */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label>Checklist</Label>
                {checklistTotal > 0 && (
                  <span className="text-xs text-muted-foreground">{checklistDone}/{checklistTotal}</span>
                )}
              </div>
              <div className="space-y-2 mb-2">
                {(form.checklist || []).map((item, i) => (
                  <div key={i} className="flex items-start gap-2 group">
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
                    <button
                      onClick={() => removeCheckItem(i)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity mt-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-destructive" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="Add checklist item..."
                  value={newCheckItem}
                  onChange={(e) => setNewCheckItem(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addCheckItem())}
                  className="text-sm"
                />
                <Button type="button" size="sm" variant="outline" onClick={addCheckItem}>
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Photos */}
            <div>
              <Label className="mb-2 block">Photos</Label>
              <div className="grid grid-cols-3 gap-2 mb-2">
                {(form.photos || []).map((url, i) => (
                  <div key={i} className="relative group aspect-square rounded-lg overflow-hidden bg-muted">
                    <img src={url} alt="" className="w-full h-full object-cover" />
                    <button
                      onClick={() => removePhoto(i)}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="w-3 h-3 text-white" />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="aspect-square rounded-lg border-2 border-dashed border-border flex flex-col items-center justify-center gap-1 text-muted-foreground hover:border-accent hover:text-accent transition-colors"
                >
                  {uploading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <Camera className="w-5 h-5" />
                      <span className="text-[10px]">Upload</span>
                    </>
                  )}
                </button>
              </div>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
            </div>

            <TemplatePicker
              open={showPicker}
              onClose={() => setShowPicker(false)}
              onSelect={applyTemplate}
              templates={templates}
            />

            <div className="flex flex-wrap gap-2 pt-4 border-t">
              {task?.id && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => { onDelete(task.id); onClose(); }}
                >
                  Delete
                </Button>
              )}
              {/* Request Redo — only on existing saved tasks */}
              {task?.id && task.status !== "redo_required" && (
                <Button
                  variant="outline"
                  size="sm"
                  className="border-destructive/50 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => setShowRedo(true)}
                >
                  <RotateCcw className="w-4 h-4 mr-1.5" />
                  Request Redo
                </Button>
              )}
              <div className="flex-1" />
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button onClick={handleSave}>Save Task</Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {task?.id && (
        <RedoDialog
          open={showRedo}
          onClose={() => setShowRedo(false)}
          task={task}
          onRedoComplete={() => {
            queryClient.invalidateQueries({ queryKey: ["tasks"] });
            onClose();
          }}
        />
      )}
    </>
  );
}