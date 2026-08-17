import { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CrewMultiSelect from "@/components/ui/CrewMultiSelect";
import { base44 } from "@/api/base44Client";
import { Loader2, CheckCircle2 } from "lucide-react";
import { PHASE_COLORS, PHASE_ORDER } from "@/lib/phaseConfig";
import { cn } from "@/lib/utils";

// Resolve a task's true phase: prefer any non-general phase; for tasks stuck on "general"
// fall back to their subtasks' most common phase.
function resolvePhase(task, allTemplateTasks) {
  if (task.phase && task.phase !== "general") return task.phase;
  const subs = allTemplateTasks.filter(t => t.parent_task_id === task.id && t.task_tier === "subtask");
  const freq = {};
  subs.forEach(s => {
    if (s.phase && s.phase !== "general") freq[s.phase] = (freq[s.phase] || 0) + 1;
  });
  const best = Object.entries(freq).sort((a, b) => b[1] - a[1])[0];
  return best ? best[0] : (task.phase || "general");
}

function PhaseChip({ phase }) {
  const cfg = PHASE_COLORS[phase] || PHASE_COLORS.general;
  return (
    <span
      className="inline-block px-2 py-0.5 rounded-md border text-[10px] font-semibold capitalize"
      style={{ backgroundColor: cfg.hex + "33", borderColor: cfg.hex, color: cfg.darkText }}
    >
      {cfg.label}
    </span>
  );
}

export default function AddTaskToBuildDialog({
  open,
  onClose,
  buildId,
  buildName,
  masterTasks = [],       // all task records with is_template=true
  allTemplateTasks = [],  // same set, used for subtask lookups
  crew = [],
  onSuccess,
}) {
  const [phase, setPhase] = useState("");
  const [selectedMasterId, setSelectedMasterId] = useState(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState({});

  const parents = useMemo(
    () => masterTasks.filter(t => t.task_tier === "parent"),
    [masterTasks]
  );

  // Resolve each parent's true phase
  const parentsByPhase = useMemo(() => {
    if (!phase) return [];
    return parents.filter(p => resolvePhase(p, allTemplateTasks) === phase);
  }, [parents, phase, allTemplateTasks]);

  const selectedMaster = parents.find(p => p.id === selectedMasterId);

  const handlePhaseChange = (val) => {
    setPhase(val);
    setSelectedMasterId(null); // reset task selection when phase changes
  };

  const validate = () => {
    const e = {};
    if (!phase) e.phase = "Required";
    if (!selectedMasterId) e.task = "Required";
    if (!startDate) e.startDate = "Required";
    if (!endDate) e.endDate = "Required";
    if (endDate && startDate && endDate < startDate) e.endDate = "Must be after start date";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleAdd = async () => {
    if (!validate()) return;
    setIsSaving(true);

    try {
      const resolvedPhase = resolvePhase(selectedMaster, allTemplateTasks);

      // Clone the parent task into this build
      const clonedParent = await base44.entities.Task.create({
        title: selectedMaster.title,
        description: selectedMaster.description || "",
        phase: resolvedPhase,
        task_tier: "parent",
        bus_build_id: buildId,
        status: "todo",
        priority: selectedMaster.priority || "medium",
        start_date: startDate,
        end_date: endDate,
        assigned_to: assignedTo || "",
      });

      // Clone all subtasks for this parent
      const subtasks = allTemplateTasks.filter(
        t => t.parent_task_id === selectedMaster.id && t.task_tier === "subtask"
      );
      for (const sub of subtasks) {
        await base44.entities.Task.create({
          title: sub.title,
          description: sub.description || "",
          phase: sub.phase && sub.phase !== "general" ? sub.phase : resolvedPhase,
          task_tier: "subtask",
          parent_task_id: clonedParent.id,
          bus_build_id: buildId,
          checklist: sub.checklist || [],
          status: "todo",
          priority: sub.priority || "medium",
          start_date: startDate,
          end_date: endDate,
          assigned_to: assignedTo || "",
        });
      }

      onSuccess?.();
      handleClose();
    } finally {
      setIsSaving(false);
    }
  };

  const handleClose = () => {
    setPhase("");
    setSelectedMasterId(null);
    setStartDate("");
    setEndDate("");
    setAssignedTo("");
    setErrors({});
    onClose();
  };

  const phaseCfg = phase ? PHASE_COLORS[phase] : null;

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">Add Task to Build</DialogTitle>
          {buildName && (
            <p className="text-xs text-muted-foreground mt-0.5">
              Adding to: <span className="font-medium text-foreground">{buildName}</span>
            </p>
          )}
        </DialogHeader>

        <div className="space-y-5 py-1">
          {/* Step 1: Phase */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">
              1. Select Phase <span className="text-destructive">*</span>
            </Label>
            <div className="grid grid-cols-3 gap-2">
              {PHASE_ORDER.map(key => {
                const cfg = PHASE_COLORS[key];
                const isSelected = phase === key;
                return (
                  <button
                    key={key}
                    onClick={() => handlePhaseChange(key)}
                    className={cn(
                      "px-3 py-2 rounded-lg border-2 text-xs font-semibold capitalize transition-all",
                      isSelected ? "border-opacity-100 shadow-sm" : "border-border text-muted-foreground hover:border-border/60"
                    )}
                    style={isSelected ? {
                      backgroundColor: cfg.hex + "22",
                      borderColor: cfg.hex,
                      color: cfg.darkText,
                    } : {}}
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>
            {errors.phase && <p className="text-xs text-destructive">{errors.phase}</p>}
          </div>

          {/* Step 2: Task from Library */}
          {phase && (
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">
                2. Select Task from Library <span className="text-destructive">*</span>
              </Label>
              {parentsByPhase.length === 0 ? (
                <p className="text-sm text-muted-foreground py-3 text-center bg-muted/40 rounded-lg">
                  No master tasks in the <strong>{phaseCfg?.label}</strong> phase yet.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {parentsByPhase.map(task => {
                    const effectivePhase = resolvePhase(task, allTemplateTasks);
                    const subtaskCount = allTemplateTasks.filter(t => t.parent_task_id === task.id).length;
                    const isSelected = selectedMasterId === task.id;
                    return (
                      <button
                        key={task.id}
                        onClick={() => setSelectedMasterId(task.id)}
                        className={cn(
                          "w-full text-left px-4 py-3 rounded-lg border-2 transition-all flex items-center justify-between gap-3",
                          isSelected ? "border-primary bg-primary/5" : "border-border hover:bg-muted/40"
                        )}
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-sm truncate">{task.title}</div>
                          <div className="flex items-center gap-2 mt-1">
                            <PhaseChip phase={effectivePhase} />
                            {subtaskCount > 0 && (
                              <span className="text-[10px] text-muted-foreground">{subtaskCount} sub-tasks</span>
                            )}
                          </div>
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
              {errors.task && <p className="text-xs text-destructive">{errors.task}</p>}
            </div>
          )}

          {/* Step 3: Dates (required) */}
          {selectedMasterId && (
            <>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">
                  3. Schedule <span className="text-destructive">*</span>
                </Label>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Start Date</Label>
                    <Input
                      type="date"
                      value={startDate}
                      onChange={e => setStartDate(e.target.value)}
                      className={cn("h-8 text-sm", errors.startDate && "border-destructive")}
                    />
                    {errors.startDate && <p className="text-xs text-destructive">{errors.startDate}</p>}
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">End Date</Label>
                    <Input
                      type="date"
                      value={endDate}
                      onChange={e => setEndDate(e.target.value)}
                      className={cn("h-8 text-sm", errors.endDate && "border-destructive")}
                    />
                    {errors.endDate && <p className="text-xs text-destructive">{errors.endDate}</p>}
                  </div>
                </div>
              </div>

              {/* Step 4: Crew (optional) */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">4. Crew Assignment <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <CrewMultiSelect
                  crew={crew}
                  value={assignedTo}
                  onChange={setAssignedTo}
                />
              </div>
            </>
          )}
        </div>

        <DialogFooter className="gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={handleClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleAdd} disabled={isSaving || !selectedMasterId}>
            {isSaving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Add to Build
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}