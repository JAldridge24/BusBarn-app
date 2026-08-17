import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { format, parseISO } from "date-fns";
import { X } from "lucide-react";

const statusColors = {
  todo: "bg-slate-100 text-slate-700",
  in_progress: "bg-blue-100 text-blue-700",
  review: "bg-amber-100 text-amber-700",
  done: "bg-emerald-100 text-emerald-700",
  redo_required: "bg-red-100 text-red-700",
};

const phaseLabels = {
  electrical: "⚡ Electrical",
  carpentry: "🪚 Carpentry",
  plumbing: "🔧 Plumbing",
  exterior: "🚌 Exterior",
  inspection: "✓ Inspection",
  general: "📋 General",
};

export default function TaskInfoPopup({ task, open, onClose, crew = [] }) {
  const assignee = crew.find(c => (c.display_name || c.full_name || c.email) === task.assigned_to);
  const statusColor = statusColors[task.status] || "bg-slate-100 text-slate-700";

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-start justify-between gap-2">
            <span className="flex-1 truncate">{task.title}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Status */}
          <div>
            <p className="text-xs text-muted-foreground font-medium mb-2">Status</p>
            <Badge className={`capitalize ${statusColor}`}>
              {task.status.replace(/_/g, " ")}
            </Badge>
          </div>

          {/* Assignee */}
          {assignee && (
            <div>
              <p className="text-xs text-muted-foreground font-medium mb-2">Assigned To</p>
              <div className="flex items-center gap-2">
                <Avatar className="w-6 h-6">
                  {assignee.avatar_url && <AvatarImage src={assignee.avatar_url} />}
                  <AvatarFallback className="text-xs">
                    {(assignee.display_name || assignee.full_name || "").split(" ").map(n => n[0]).join("")}
                  </AvatarFallback>
                </Avatar>
                <div className="text-sm">
                  <p className="font-medium">{assignee.display_name || assignee.full_name}</p>
                  <p className="text-xs text-muted-foreground capitalize">{assignee.role}</p>
                </div>
              </div>
            </div>
          )}

          {/* Phase */}
          {task.phase && (
            <div>
              <p className="text-xs text-muted-foreground font-medium mb-2">Phase</p>
              <Badge variant="outline">{phaseLabels[task.phase]}</Badge>
            </div>
          )}

          {/* Dates */}
          {(task.start_date || task.due_date || task.end_date) && (
            <div>
              <p className="text-xs text-muted-foreground font-medium mb-2">Timeline</p>
              <div className="space-y-1 text-sm">
                {task.start_date && (
                  <p><span className="text-muted-foreground">Start:</span> {format(parseISO(task.start_date), "MMM d, yyyy")}</p>
                )}
                {task.end_date && (
                  <p><span className="text-muted-foreground">End:</span> {format(parseISO(task.end_date), "MMM d, yyyy")}</p>
                )}
                {task.due_date && (
                  <p><span className="text-muted-foreground">Due:</span> {format(parseISO(task.due_date), "MMM d, yyyy")}</p>
                )}
              </div>
            </div>
          )}

          {/* Description */}
          {task.description && (
            <div>
              <p className="text-xs text-muted-foreground font-medium mb-2">Description</p>
              <p className="text-sm text-foreground">{task.description}</p>
            </div>
          )}

          {/* Priority */}
          {task.priority && (
            <div>
              <p className="text-xs text-muted-foreground font-medium mb-2">Priority</p>
              <Badge variant="outline" className="capitalize">{task.priority}</Badge>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <Button variant="outline" onClick={onClose}>Close</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}