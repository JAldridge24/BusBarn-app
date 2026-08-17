import { useState, useRef } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Camera, X, Loader2, LayoutTemplate, Pencil, Check } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PHASE_COLORS } from "@/lib/phaseConfig";
import TemplatePicker from "@/components/templates/TemplatePicker";
import CrewMultiSelect from "@/components/ui/CrewMultiSelect";

export default function SubtaskDetailSheet({ task, parentTask, open, onClose, onSave, onDelete, crewMembers, currentUser }) {
  const [form, setForm] = useState(() => {
    const t = task || {};
    return { ...t, photos: (t.photos || []).map(p => typeof p === "string" ? { url: p, comment: "" } : { url: p?.url || "", comment: p?.comment || "" }) };
  });
  const [newCheckItem, setNewCheckItem] = useState("");
  const [uploading, setUploading] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const fileRef = useRef();
  const replaceFileRef = useRef();
  const replacingIdxRef = useRef(null);
  const [replacingPhotoIdx, setReplacingPhotoIdx] = useState(null);
  const [editingPhotoCommentIdx, setEditingPhotoCommentIdx] = useState(null);
  const [photoCommentDraft, setPhotoCommentDraft] = useState("");

  const isAdmin = currentUser?.role === "admin";

  // Derive auto status from checklist state
  const deriveStatus = (currentStatus, checklist) => {
    const total = (checklist || []).length;
    const done = (checklist || []).filter(c => c.done).length;
    // todo → in_progress on first interaction (handled at call site)
    // in_progress → review if all checked
    if (currentStatus === "in_progress" && total > 0 && done === total) return "review";
    // admin unchecks on done/review → redo_required
    if (isAdmin && (currentStatus === "done" || currentStatus === "review") && total > 0 && done < total) return "redo_required";
    return currentStatus;
  };

  const { data: templates = [] } = useQuery({
    queryKey: ["templates"],
    queryFn: () => base44.entities.TaskTemplate.list(),
  });

  // All tasks for prerequisite picker
  const { data: allTasks = [] } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => base44.entities.Task.list(),
  });
  const siblingTasks = allTasks.filter(t => t.bus_build_id === (task?.bus_build_id || form.bus_build_id) && t.id !== task?.id);
  const dependsOnTask = siblingTasks.find(t => t.id === form.depends_on_id);

  const applyTemplate = (template) => {
    setForm(f => ({
      ...f,
      checklist: (template.checklist || []).map(item => ({ ...item, done: false })),
    }));
  };

  const toggleCheckItem = (index) => {
    const newChecklist = [...(form.checklist || [])];
    newChecklist[index] = { ...newChecklist[index], done: !newChecklist[index].done };
    // todo → in_progress on first check
    let newStatus = form.status;
    if (newStatus === "todo") newStatus = "in_progress";
    newStatus = deriveStatus(newStatus, newChecklist);
    setForm({ ...form, checklist: newChecklist, status: newStatus });
  };

  const addCheckItem = () => {
    if (!newCheckItem.trim()) return;
    setForm({
      ...form,
      checklist: [...(form.checklist || []), { text: newCheckItem, description: "", done: false }],
    });
    setNewCheckItem("");
  };

  const removeCheckItem = (index) => {
    setForm({ ...form, checklist: (form.checklist || []).filter((_, i) => i !== index) });
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    setForm(f => ({ ...f, photos: [...(f.photos || []), { url: file_url, comment: "" }] }));
    setUploading(false);
    toast.success("Photo uploaded");
    e.target.value = "";
  };

  const handleReplacePhoto = async (e) => {
    const file = e.target.files?.[0];
    const idx = replacingIdxRef.current;
    if (!file || idx === null) return;
    setReplacingPhotoIdx(idx);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    setForm(f => ({ ...f, photos: f.photos.map((p, i) => i === idx ? { ...p, url: file_url } : p) }));
    setReplacingPhotoIdx(null);
    replacingIdxRef.current = null;
    e.target.value = "";
  };

  const removePhoto = (index) => {
    setForm({ ...form, photos: (form.photos || []).filter((_, i) => i !== index) });
  };

  const handleSave = () => {
    onSave(form);
    onClose();
  };

  const checklistDone = (form.checklist || []).filter(c => c.done).length;
  const checklistTotal = (form.checklist || []).length;

  return (
    <>
      <Sheet open={open} onOpenChange={onClose}>
        <SheetContent className="overflow-y-auto w-full sm:max-w-lg">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2 flex-wrap">
              <div className="flex flex-col gap-0.5">
                <span>{task?.id ? "Edit Subtask" : "New Subtask"}</span>
                {parentTask && (
                  <span className="text-xs font-normal text-muted-foreground">
                    Under: {parentTask.title}
                  </span>
                )}
              </div>
              {form.phase && (
                <Badge className={cn("text-[10px] py-0 font-semibold ml-auto", PHASE_COLORS[form.phase].badge)}>
                  {form.phase}
                </Badge>
              )}
            </SheetTitle>
          </SheetHeader>

          <div className="space-y-5 mt-6">
            {/* Template picker */}
            {templates.length > 0 && (
              <button
                onClick={() => setShowPicker(true)}
                className="w-full flex items-center gap-2.5 px-4 py-3 rounded-xl border-2 border-dashed border-border hover:border-accent hover:bg-accent/5 transition-all text-sm text-muted-foreground hover:text-accent"
              >
                <LayoutTemplate className="w-4 h-4 shrink-0" />
                <span>Attach a checklist template...</span>
              </button>
            )}

            <div>
              <Label>Title *</Label>
              <Input
                value={form.title || ""}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Rear Lounge"
              />
            </div>

            <div>
              <Label>Description</Label>
              <Textarea
                value={form.description || ""}
                onChange={(e) => {
                  const newStatus = form.status === "todo" ? "in_progress" : form.status;
                  setForm({ ...form, description: e.target.value, status: newStatus });
                }}
                placeholder="Subtask details..."
                className="h-20"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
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
              <CrewMultiSelect
                crew={crewMembers}
                value={form.assigned_to || ""}
                onChange={v => setForm({ ...form, assigned_to: v })}
              />
            </div>

            {/* Depends On */}
            {siblingTasks.length > 0 && (
              <div>
                <Label>Prerequisite Task</Label>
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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Start Date</Label>
                <Input type="date" value={form.start_date || ""} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
              </div>
              <div>
                <Label>End Date</Label>
                <Input type="date" value={form.end_date || ""} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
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
                    <Checkbox checked={item.done} onCheckedChange={() => toggleCheckItem(i)} className="mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <span className={`text-sm block ${item.done ? "line-through text-muted-foreground" : ""}`}>{item.text}</span>
                      {item.description && <span className="text-xs text-muted-foreground block">{item.description}</span>}
                    </div>
                    <button onClick={() => removeCheckItem(i)} className="opacity-0 group-hover:opacity-100 transition-opacity mt-0.5">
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
              <div className="space-y-2 mb-3">
                {(form.photos || []).map((photo, i) => (
                  <div key={i} className="flex gap-2 items-start group">
                    <div className="relative shrink-0 w-20 h-20 rounded-lg overflow-hidden bg-muted">
                      <img src={photo.url} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => { replacingIdxRef.current = i; replaceFileRef.current?.click(); }}
                        className="absolute bottom-0.5 right-0.5 w-6 h-6 rounded-full bg-black/60 flex items-center justify-center"
                      >
                        {replacingPhotoIdx === i
                          ? <Loader2 className="w-3 h-3 text-white animate-spin" />
                          : <Pencil className="w-3 h-3 text-white" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => removePhoto(i)}
                        className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="w-3 h-3 text-white" />
                      </button>
                    </div>
                    <div className="flex-1 min-w-0 pt-0.5">
                      {editingPhotoCommentIdx === i ? (
                        <div className="flex items-center gap-1">
                          <input
                            autoFocus
                            className="flex-1 text-xs border border-border rounded px-2 py-1.5 bg-background min-w-0"
                            value={photoCommentDraft}
                            onChange={e => setPhotoCommentDraft(e.target.value)}
                            onKeyDown={e => {
                              if (e.key === "Enter") { setForm(f => ({ ...f, photos: f.photos.map((p, pi) => pi === i ? { ...p, comment: photoCommentDraft } : p) })); setEditingPhotoCommentIdx(null); }
                              if (e.key === "Escape") setEditingPhotoCommentIdx(null);
                            }}
                            placeholder="Add a comment..."
                          />
                          <button type="button" onClick={() => { setForm(f => ({ ...f, photos: f.photos.map((p, pi) => pi === i ? { ...p, comment: photoCommentDraft } : p) })); setEditingPhotoCommentIdx(null); }} className="shrink-0 text-emerald-600 p-1">
                            <Check className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => setEditingPhotoCommentIdx(null)} className="shrink-0 text-muted-foreground p-1">
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="text-xs text-left w-full text-muted-foreground hover:text-foreground transition-colors leading-snug"
                          onClick={() => { setEditingPhotoCommentIdx(i); setPhotoCommentDraft(photo.comment || ""); }}
                        >
                          {photo.comment
                            ? <span>{photo.comment}</span>
                            : <span className="italic opacity-50">Click to add comment...</span>}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg border-2 border-dashed border-border text-muted-foreground hover:border-accent hover:text-accent transition-colors text-xs disabled:opacity-50"
              >
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Camera className="w-4 h-4" /><span>Add Photo</span></>}
              </button>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
              <input ref={replaceFileRef} type="file" accept="image/*" className="hidden" onChange={handleReplacePhoto} />
            </div>

            <TemplatePicker
              open={showPicker}
              onClose={() => setShowPicker(false)}
              onSelect={applyTemplate}
              templates={templates}
            />

            <div className="flex flex-wrap gap-2 pt-4 border-t">
              {task?.id && (
                <Button variant="destructive" size="sm" onClick={() => { onDelete(task.id); onClose(); }}>
                  Delete
                </Button>
              )}
              <div className="flex-1" />
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button onClick={handleSave} disabled={!form.title?.trim()}>Save Subtask</Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}