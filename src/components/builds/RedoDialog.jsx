import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { AlertTriangle, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { toast } from "sonner";

const PHASE_ORDER = ["electrical", "carpentry", "plumbing", "finishing", "inspection"];

const PHASE_LABELS = {
  electrical: "Electrical",
  carpentry: "Carpentry",
  plumbing: "Plumbing",
  finishing: "Finishing",
  inspection: "Inspection",
};

export default function RedoDialog({ open, onClose, task, onRedoComplete }) {
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);

  const prevPhase = (() => {
    const idx = PHASE_ORDER.indexOf(task?.phase);
    return idx > 0 ? PHASE_ORDER[idx - 1] : PHASE_ORDER[0];
  })();

  const handleSubmit = async () => {
    if (!reason.trim()) return;
    setLoading(true);

    try {
      // 1. Flag original task as redo_required
      await base44.entities.Task.update(task.id, {
        status: "redo_required",
        redo_reason: reason.trim(),
      });

      // 2. Create a high-priority linked redo task in the previous department
      const redoTask = await base44.entities.Task.create({
        title: `REDO: ${task.title}`,
        description: `Redo requested — Reason: ${reason.trim()}\n\nOriginal task: ${task.title}`,
        bus_build_id: task.bus_build_id,
        phase: prevPhase,
        priority: "urgent",
        status: "todo",
        redo_source_id: task.id,
      });

      // 3. Post alert to Shop Chat
      let currentUser = null;
      try { currentUser = await base44.auth.me(); } catch {}
      const senderName = currentUser?.full_name || currentUser?.email || "System";

      await base44.entities.ShopMessage.create({
        text: `🔴 REDO REQUIRED — "${task.title}" has been flagged for redo.\nReason: ${reason.trim()}\nA new urgent task has been created for the ${PHASE_LABELS[prevPhase]} department.`,
        sender_name: senderName,
        sender_email: currentUser?.email || "",
      });

      toast.success("Redo requested — urgent task created & Shop Chat notified");
      onRedoComplete?.();
      onClose();
    } catch (err) {
      toast.error("Failed to submit redo request");
    } finally {
      setLoading(false);
      setReason("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="w-5 h-5" />
            <DialogTitle className="text-destructive">Request Redo</DialogTitle>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm">
            <p className="font-medium text-destructive mb-1">This will:</p>
            <ul className="text-muted-foreground space-y-0.5 list-disc list-inside text-xs">
              <li>Flag <span className="font-semibold text-foreground">"{task?.title}"</span> as <span className="text-destructive font-semibold">Redo Required</span></li>
              <li>Create an urgent task for the <span className="font-semibold text-foreground">{PHASE_LABELS[prevPhase]}</span> department</li>
              <li>Post an alert to Shop Chat</li>
            </ul>
          </div>

          <div>
            <Label>Reason for Redo *</Label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Part B damaged during assembly, wiring does not match spec..."
              className="h-24 mt-1"
              autoFocus
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button
            variant="destructive"
            onClick={handleSubmit}
            disabled={!reason.trim() || loading}
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            Submit Redo Request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}