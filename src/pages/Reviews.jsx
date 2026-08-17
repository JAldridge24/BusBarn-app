import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { CheckCircle2, RotateCcw, CalendarDays, ClipboardList, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { PHASE_COLORS } from "@/lib/phaseConfig";
import { parseISO, isValid, format } from "date-fns";

const statusColors = {
  todo: "bg-slate-100 text-slate-600",
  in_progress: "bg-blue-100 text-blue-700",
  review: "bg-violet-100 text-violet-700",
  done: "bg-emerald-100 text-emerald-700",
  redo_required: "bg-red-100 text-red-700",
};

function RedoDialog({ task, open, onClose, onSubmit }) {
  const [selectedItems, setSelectedItems] = useState([]);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const checklist = task?.checklist || [];

  const toggle = (i) => {
    setSelectedItems(prev =>
      prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i]
    );
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    await onSubmit(selectedItems, note);
    setSubmitting(false);
    setSelectedItems([]);
    setNote("");
  };

  if (!task) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-red-700 flex items-center gap-2">
            <RotateCcw className="w-4 h-4" />
            Request Redo — {task.title}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {checklist.length > 0 && (
            <div>
              <Label className="text-xs text-muted-foreground font-medium block mb-2">
                Select problem checklist items (will be unchecked &amp; highlighted):
              </Label>
              <div className="space-y-2 max-h-52 overflow-y-auto">
                {checklist.map((item, i) => (
                  <div
                    key={i}
                    className={cn(
                      "flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors cursor-pointer",
                      selectedItems.includes(i) ? "border-red-400 bg-red-50" : "border-border bg-card"
                    )}
                    onClick={() => toggle(i)}
                  >
                    <Checkbox
                      checked={selectedItems.includes(i)}
                      onCheckedChange={() => toggle(i)}
                      className="data-[state=checked]:bg-red-600 data-[state=checked]:border-red-600"
                    />
                    <span className={cn("text-sm", selectedItems.includes(i) && "text-red-700 font-medium")}>
                      {item.text}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div>
            <Label className="text-xs text-muted-foreground font-medium block mb-1">
              Describe the issue (sent to assignee):
            </Label>
            <Textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="e.g., Wiring is not properly secured behind panel B..."
              className="h-20 text-sm"
            />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button
            className="bg-red-600 hover:bg-red-700 text-white gap-1.5"
            onClick={handleSubmit}
            disabled={submitting || !note.trim()}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {submitting ? "Sending…" : "Send Redo Request"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReviewCard({ task, build, onApprove, onRequestRedo, approving }) {
  const checklist = task.checklist || [];
  const checklistDone = checklist.filter(c => c.done).length;
  const endDate = task.end_date && isValid(parseISO(task.end_date)) ? format(parseISO(task.end_date), "MMM d") : null;

  return (
    <Card className="p-4 border border-violet-200 bg-violet-50/40 shadow-sm">
      <div className="flex items-start gap-4">
        {/* Bus badge */}
        <div className="shrink-0 w-12 h-12 rounded-xl bg-violet-100 flex flex-col items-center justify-center text-center">
          <span className="text-[9px] text-violet-500 uppercase tracking-wider">Bus</span>
          <span className="text-sm font-bold text-violet-700 leading-tight">
            {build?.name?.match(/\d+/)?.[0] || "—"}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm">{task.title}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{build?.name}</p>
          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
            <Badge className="text-[10px] px-1.5 py-0 bg-violet-100 text-violet-700">Pending Review</Badge>
            {task.phase && (
              <Badge className={cn("text-[10px] py-0 font-semibold", PHASE_COLORS[task.phase]?.badge)}>
                {task.phase}
              </Badge>
            )}
            {task.assigned_to && (
              <span className="text-[10px] text-muted-foreground">Assignee: {task.assigned_to}</span>
            )}
            {endDate && (
              <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                <CalendarDays className="w-3 h-3" />{endDate}
              </span>
            )}
            {checklist.length > 0 && (
              <span className="text-[10px] text-emerald-600 font-medium flex items-center gap-1">
                <ClipboardList className="w-3 h-3" />
                {checklistDone}/{checklist.length} items
              </span>
            )}
          </div>
          {(task.photos || []).length > 0 && (
            <div className="mt-2 pt-2 border-t border-violet-200/60">
              <p className="text-[10px] text-muted-foreground mb-1.5 font-medium">
                📸 {task.photos.length} photo{task.photos.length !== 1 ? "s" : ""} submitted
              </p>
              <div className="flex gap-1.5 flex-wrap">
                {task.photos.slice(0, 8).map((photo, i) => {
                  const url = typeof photo === "string" ? photo : photo?.url;
                  const comment = typeof photo === "object" ? photo?.comment : null;
                  return (
                    <div key={i} className="flex flex-col gap-0.5">
                      <img src={url} alt="" className="w-12 h-12 rounded-lg object-cover border border-violet-200" />
                      {comment && (
                        <p className="text-[10px] text-muted-foreground max-w-[48px] truncate" title={comment}>{comment}</p>
                      )}
                    </div>
                  );
                })}
                {task.photos.length > 8 && (
                  <span className="text-[10px] text-muted-foreground self-end pb-1">+{task.photos.length - 8} more</span>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 shrink-0">
          <Button
            size="sm"
            className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white h-8 text-xs"
            onClick={onApprove}
            disabled={approving}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {approving ? "Saving…" : "Approve"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 border-red-300 text-red-600 hover:bg-red-50 h-8 text-xs"
            onClick={onRequestRedo}
            disabled={approving}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Request Redo
          </Button>
        </div>
      </div>
    </Card>
  );
}

export default function Reviews() {
  const [redoTask, setRedoTask] = useState(null);
  const [approvingId, setApprovingId] = useState(null);
  const queryClient = useQueryClient();

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => base44.entities.Task.list(),
  });

  const { data: builds = [] } = useQuery({
    queryKey: ["builds"],
    queryFn: () => base44.entities.BusBuild.list(),
  });

  const updateTask = useMutation({
    mutationFn: (data) => base44.entities.Task.update(data.id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tasks"] }),
  });

  const reviewQueue = tasks.filter(t =>
    t.task_tier === "subtask" && !t.is_template && t.status === "review"
  ).sort((a, b) => new Date(a.updated_date) - new Date(b.updated_date));

  const handleApprove = async (task) => {
    setApprovingId(task.id);
    await updateTask.mutateAsync({ id: task.id, status: "done" });
    setApprovingId(null);
  };

  const handleRedoSubmit = async (task, problemItemIndices, note) => {
    const newChecklist = (task.checklist || []).map((item, i) => {
      if (problemItemIndices.includes(i)) {
        return { ...item, done: false, problem: true };
      }
      return { ...item, problem: false };
    });

    await updateTask.mutateAsync({
      id: task.id,
      status: "redo_required",
      priority: "high",
      redo_reason: note,
      checklist: newChecklist,
    });
    setRedoTask(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Reviews</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Tasks submitted for quality approval — approve or send back for rework
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <div key={i} className="h-24 rounded-xl bg-muted animate-pulse" />)}
        </div>
      ) : reviewQueue.length === 0 ? (
        <div className="text-center py-20 border-2 border-dashed border-border rounded-xl text-muted-foreground">
          <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-500 opacity-60" />
          <p className="font-medium">No tasks pending review</p>
          <p className="text-sm mt-1">All caught up — great work!</p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <span className="text-sm font-medium text-muted-foreground">{reviewQueue.length} task{reviewQueue.length !== 1 ? "s" : ""} awaiting review</span>
          </div>
          {reviewQueue.map(task => (
            <ReviewCard
              key={task.id}
              task={task}
              build={builds.find(b => b.id === task.bus_build_id)}
              onApprove={() => handleApprove(task)}
              onRequestRedo={() => setRedoTask(task)}
              approving={approvingId === task.id}
            />
          ))}
        </div>
      )}

      <RedoDialog
        task={redoTask}
        open={!!redoTask}
        onClose={() => setRedoTask(null)}
        onSubmit={(indices, note) => handleRedoSubmit(redoTask, indices, note)}
      />
    </div>
  );
}