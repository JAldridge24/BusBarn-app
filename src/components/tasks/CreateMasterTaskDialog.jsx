import { useState, useMemo, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Search, X, Check } from "lucide-react";

export default function CreateMasterTaskDialog({ task, open, onClose, onSave, allLibrarySubtasks = [] }) {
  const [form, setForm] = useState(task?.id ? task : { title: "" });
  const [selectedSubtaskIds, setSelectedSubtaskIds] = useState([]);
  const [search, setSearch] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Show all subtasks in dropdown (including already selected, so checkmark is visible)
  const filtered = useMemo(() =>
    allLibrarySubtasks.filter(s =>
      s.title.toLowerCase().includes(search.toLowerCase())
    ),
    [allLibrarySubtasks, search]
  );

  const selectedSubtasks = allLibrarySubtasks.filter(s => selectedSubtaskIds.includes(s.id));

  const toggleSubtask = (id) => {
    setSelectedSubtaskIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    if (!form.title.trim()) return;
    setError("");
    setSaving(true);
    await onSave(form, selectedSubtaskIds, (errMsg) => setError(errMsg));
    setSaving(false);
  };

  const isNew = !task?.id;

  return (
    // onOpenChange intentionally not wired to onClose — only buttons close this dialog
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent
        className="sm:max-w-md"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{task?.id ? "Edit Master Task" : "Create Master Task"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <Label>Task Name *</Label>
            <Input
              autoFocus
              placeholder="e.g., Solar Panel Install"
              value={form.title || ""}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && !dropdownOpen && handleSave()}
            />
          </div>

          {isNew && allLibrarySubtasks.length > 0 && (
            <div>
              <Label>Add Existing Sub-Tasks <span className="text-muted-foreground font-normal">(optional)</span></Label>

              {/* Search + dropdown */}
              <div className="relative mt-1.5" ref={dropdownRef}>
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                <Input
                  placeholder="Search sub-tasks..."
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setDropdownOpen(true); }}
                  onFocus={() => setDropdownOpen(true)}
                  className="pl-8 text-sm"
                />
                {dropdownOpen && (
                  <div className="absolute z-50 w-full mt-1 bg-popover border rounded-md shadow-md max-h-48 overflow-y-auto">
                    {filtered.length === 0 ? (
                      <p className="text-xs text-muted-foreground px-3 py-2">No results</p>
                    ) : (
                      filtered.map(s => {
                        const isSelected = selectedSubtaskIds.includes(s.id);
                        return (
                          <button
                            key={s.id}
                            type="button"
                            className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors flex items-center gap-2"
                            onMouseDown={(e) => { e.preventDefault(); toggleSubtask(s.id); }}
                          >
                            {/* Checkmark placeholder — always reserve space */}
                            <span className="w-4 h-4 shrink-0 flex items-center justify-center">
                              {isSelected && <Check className="w-3.5 h-3.5 text-primary" />}
                            </span>
                            <span className="truncate flex-1">{s.title}</span>
                            {s.checklist?.length > 0 && (
                              <span className="text-xs text-muted-foreground shrink-0">{s.checklist.length} items</span>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* Selected chips — always visible once something is staged */}
              {selectedSubtasks.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  <p className="text-xs text-emerald-600 font-medium">
                    {selectedSubtasks.length} sub-task{selectedSubtasks.length !== 1 ? "s" : ""} staged
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedSubtasks.map(s => (
                      <Badge key={s.id} variant="secondary" className="gap-1 pr-1 text-xs">
                        {s.title}
                        <button
                          type="button"
                          onClick={() => toggleSubtask(s.id)}
                          className="ml-0.5 hover:text-destructive transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {error && (
          <p className="text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
            {error}
          </p>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} disabled={!form.title?.trim() || saving}>
            {saving ? "Saving..." : task?.id ? "Update Task" : "Create Task"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}