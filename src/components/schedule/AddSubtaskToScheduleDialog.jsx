import { useState, useMemo } from "react";
import { addDays, format, startOfDay } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PHASE_COLORS } from "@/lib/phaseConfig";

/**
 * Dialog for inserting a single sub-task template onto a specific build.
 * Lets the user pick a build and (optionally) an existing parent master task.
 * The sub-task's phase is always inherited from the template — no fallback to "general".
 */
export default function AddSubtaskToScheduleDialog({ template, builds, allBuildTasks = [], open, onClose, onConfirm }) {
  const today = startOfDay(new Date());
  const [buildId, setBuildId] = useState(builds[0]?.id || "");
  const [parentId, setParentId] = useState("__none__");
  const [startDate, setStartDate] = useState(format(today, "yyyy-MM-dd"));
  const [endDate, setEndDate] = useState(format(addDays(today, 3), "yyyy-MM-dd"));

  // Only show parent master tasks for the selected build that share the same phase
  const eligibleParents = useMemo(() => {
    if (!buildId || !template?.phase) return [];
    return allBuildTasks.filter(
      t => t.bus_build_id === buildId &&
           t.task_tier === "parent" &&
           !t.is_template &&
           t.phase?.toLowerCase() === template.phase?.toLowerCase()
    );
  }, [buildId, allBuildTasks, template]);

  // Reset parent when build changes
  const handleBuildChange = (val) => {
    setBuildId(val);
    setParentId("__none__");
  };

  const handleConfirm = () => {
    if (!buildId || !startDate) return;
    onConfirm({
      buildId,
      parentId: parentId === "__none__" ? null : parentId,
      startDate,
      endDate,
    });
    onClose();
  };

  if (!template) return null;

  const phaseLabel = PHASE_COLORS[template.phase]?.label || template.phase;
  const phaseCfg = PHASE_COLORS[template.phase] || PHASE_COLORS.general;

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-base">Add Sub-Task to Schedule</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-1">
          {/* Sub-task info */}
          <div className="p-3 rounded-lg border" style={{ backgroundColor: phaseCfg.hex + "15", borderColor: phaseCfg.hex + "40" }}>
            <p className="text-sm font-semibold">{template.title}</p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border" style={{ backgroundColor: phaseCfg.hex + "25", borderColor: phaseCfg.hex, color: phaseCfg.darkText }}>
                {phaseLabel}
              </span>
              {template.checklist?.length > 0 && (
                <span className="text-[10px] text-muted-foreground">{template.checklist.length} checklist items</span>
              )}
            </div>
          </div>

          {/* Build selector */}
          <div className="space-y-1">
            <Label className="text-xs">Bus Build</Label>
            <Select value={buildId} onValueChange={handleBuildChange}>
              <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select build…" /></SelectTrigger>
              <SelectContent>
                {builds.map(b => (
                  <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Parent master task (optional — filtered to same phase) */}
          <div className="space-y-1">
            <Label className="text-xs">Nest under Master Task <span className="text-muted-foreground">(optional)</span></Label>
            <Select value={parentId} onValueChange={setParentId}>
              <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">
                  {eligibleParents.length === 0
                    ? "No matching master tasks — will create standalone"
                    : "Standalone (no parent)"}
                </SelectItem>
                {eligibleParents.map(p => (
                  <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {eligibleParents.length > 0 && (
              <p className="text-[10px] text-muted-foreground">Showing {phaseLabel} master tasks for this build</p>
            )}
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Start Date</Label>
              <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="h-8 text-sm" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">End Date</Label>
              <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="h-8 text-sm" />
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleConfirm} disabled={!buildId}>Add Sub-Task</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}