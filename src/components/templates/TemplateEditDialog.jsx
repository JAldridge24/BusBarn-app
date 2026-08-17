import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, GripVertical } from "lucide-react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";

export default function TemplateEditDialog({ template, open, onClose, onSave }) {
  const [form, setForm] = useState({
    title: "",
    description: "",
    phase: "general",
    priority: "medium",
    checklist: [],
    ...template,
  });
  const [newItem, setNewItem] = useState("");

  const addItem = () => {
    if (!newItem.trim()) return;
    setForm(f => ({ ...f, checklist: [...f.checklist, { text: newItem.trim(), description: "", done: false }] }));
    setNewItem("");
  };

  const removeItem = (i) => {
    setForm(f => ({ ...f, checklist: f.checklist.filter((_, idx) => idx !== i) }));
  };

  const updateItem = (i, field, value) => {
    setForm(f => {
      const list = [...f.checklist];
      list[i] = { ...list[i], [field]: value };
      return { ...f, checklist: list };
    });
  };

  const onDragEnd = (result) => {
    if (!result.destination) return;
    const { source, destination } = result;
    if (source.index === destination.index) return;
    setForm(f => {
      const list = [...f.checklist];
      const [moved] = list.splice(source.index, 1);
      list.splice(destination.index, 0, moved);
      return { ...f, checklist: list };
    });
  };

  const handleSave = () => {
    // Stamp each item with its position index before saving
    const checklist = form.checklist.map((item, i) => ({ ...item, sort_order: i }));
    onSave({ ...form, checklist });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{template?.id ? "Edit Template" : "New Task Template"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-5 py-1">
          <div>
            <Label>Template Name *</Label>
            <Input
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              placeholder="e.g., Solar Panel Prep"
            />
          </div>

          <div>
            <Label>Description</Label>
            <Textarea
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="What does this task cover?"
              className="h-18"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Phase</Label>
              <Select value={form.phase} onValueChange={v => setForm(f => ({ ...f, phase: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">General</SelectItem>
                  <SelectItem value="exterior">Exterior</SelectItem>
                  <SelectItem value="electrical">Electrical</SelectItem>
                  <SelectItem value="carpentry">Carpentry</SelectItem>
                  <SelectItem value="plumbing">Plumbing</SelectItem>
                  <SelectItem value="finishing">Finishing</SelectItem>
                  <SelectItem value="inspection">Inspection</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Priority</Label>
              <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}>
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

          {/* Checklist builder */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>Checklist Steps</Label>
              <span className="text-xs text-muted-foreground">{form.checklist.length} items</span>
            </div>

            <DragDropContext onDragEnd={onDragEnd}>
              <Droppable droppableId="checklist">
                {(provided) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className="space-y-2 mb-3 max-h-64 overflow-y-auto pr-1"
                  >
                    {form.checklist.map((item, i) => (
                      <Draggable key={i} draggableId={`item-${i}`} index={i}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            className={`flex items-start gap-2 group rounded-lg transition-colors ${snapshot.isDragging ? "bg-muted shadow-md" : ""}`}
                          >
                            <div {...provided.dragHandleProps} className="mt-2 shrink-0 cursor-grab active:cursor-grabbing">
                              <GripVertical className="w-4 h-4 text-muted-foreground/60 hover:text-muted-foreground" />
                            </div>
                            <div className="w-3.5 h-3.5 rounded border border-border shrink-0 mt-2" />
                            <div className="flex-1 space-y-1">
                              <Input
                                value={item.text}
                                onChange={e => updateItem(i, "text", e.target.value)}
                                className="h-8 text-sm"
                                placeholder="Item title"
                              />
                              <Input
                                value={item.description || ""}
                                onChange={e => updateItem(i, "description", e.target.value)}
                                className="h-7 text-xs text-muted-foreground"
                                placeholder="Description (optional)"
                              />
                            </div>
                            <button onClick={() => removeItem(i)} className="opacity-0 group-hover:opacity-100 transition-opacity shrink-0 mt-2">
                              <Trash2 className="w-3.5 h-3.5 text-destructive" />
                            </button>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </DragDropContext>

            <div className="flex gap-2">
              <Input
                placeholder="Add a checklist step..."
                value={newItem}
                onChange={e => setNewItem(e.target.value)}
                onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addItem())}
                className="text-sm"
              />
              <Button type="button" size="sm" variant="outline" onClick={addItem} className="shrink-0">
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={!form.title.trim()}>
            {template?.id ? "Update Template" : "Save Template"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}