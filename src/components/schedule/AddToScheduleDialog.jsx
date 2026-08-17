import { useState } from "react";
import { addDays, format, startOfDay } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function AddToScheduleDialog({ masterTask, subtasks, builds, open, onClose, onConfirm }) {
  const today = startOfDay(new Date());
  const [buildId, setBuildId] = useState(builds[0]?.id || "");
  const [startDate, setStartDate] = useState(format(today, "yyyy-MM-dd"));
  const [endDate, setEndDate] = useState(format(addDays(today, 14), "yyyy-MM-dd"));

  const handleConfirm = () => {
    if (!buildId || !startDate) return;
    onConfirm({ buildId, startDate, endDate });
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-base">Add to Schedule</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div>
            <p className="text-sm font-medium">{masterTask?.title}</p>
            {subtasks.length > 0 && (
              <p className="text-xs text-muted-foreground mt-0.5">
                Will also import {subtasks.length} sub-task{subtasks.length !== 1 ? "s" : ""}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Bus Build</Label>
            <Select value={buildId} onValueChange={setBuildId}>
              <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select build…" /></SelectTrigger>
              <SelectContent>
                {builds.map(b => (
                  <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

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
          <Button size="sm" onClick={handleConfirm} disabled={!buildId}>Add to Schedule</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}