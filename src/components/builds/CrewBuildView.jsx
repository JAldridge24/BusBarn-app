import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import TaskInfoPopup from "./TaskInfoPopup";

const phaseLabels = {
  electrical: "⚡ Electrical",
  carpentry: "🪚 Carpentry",
  plumbing: "🔧 Plumbing",
  exterior: "🚌 Exterior",
  inspection: "✓ Inspection",
  general: "📋 General",
};

const statusColors = {
  todo: "bg-slate-100 text-slate-700",
  in_progress: "bg-blue-100 text-blue-700",
  review: "bg-amber-100 text-amber-700",
  done: "bg-emerald-100 text-emerald-700",
  redo_required: "bg-red-100 text-red-700",
};

const phaseOrder = ["electrical", "carpentry", "plumbing", "exterior", "inspection", "general"];

export default function CrewBuildView({ tasks = [], crew = [] }) {
  const [selectedTask, setSelectedTask] = useState(null);

  // Group tasks by phase and sort with redo required at top
  const tasksByPhase = {};
  phaseOrder.forEach(phase => {
    tasksByPhase[phase] = tasks
      .filter(t => t.phase === phase)
      .sort((a, b) => {
        // Redo Required tasks always come first
        if (a.status === "redo_required" && b.status !== "redo_required") return -1;
        if (a.status !== "redo_required" && b.status === "redo_required") return 1;
        return 0;
      });
  });

  // Filter out phases with no tasks
  const activePhasesWithTasks = phaseOrder.filter(phase => tasksByPhase[phase].length > 0);

  if (activePhasesWithTasks.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground bg-card rounded-xl">
        <p className="text-sm">No tasks assigned yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {activePhasesWithTasks.map(phase => (
        <div key={phase} className="space-y-3">
          <h3 className="text-sm font-semibold capitalize flex items-center gap-2">
            {phaseLabels[phase]}
          </h3>

          <div className="space-y-2">
            {tasksByPhase[phase].map(task => (
              <Card
                key={task.id}
                className={`p-3 cursor-pointer hover:shadow-md transition-shadow ${
                  task.status === "redo_required"
                    ? "bg-red-50 border-2 border-red-400 animate-pulse"
                    : "bg-card border-0"
                }`}
                onClick={() => setSelectedTask(task)}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <h4 className={`text-sm font-medium truncate ${task.status === "redo_required" ? "text-red-700" : ""}`}>
                      {task.title}
                    </h4>
                    {task.status === "redo_required" && task.redo_reason && (
                      <p className="text-xs text-red-600 truncate mt-1 font-medium">{task.redo_reason}</p>
                    )}
                    {task.description && task.status !== "redo_required" && (
                      <p className="text-xs text-muted-foreground truncate mt-1">{task.description}</p>
                    )}
                    <div className="flex items-center gap-2 mt-2 flex-wrap">
                      {task.status === "redo_required" && (
                        <Badge className="text-xs bg-red-100 text-red-700 font-semibold">REDO REQUIRED</Badge>
                      )}
                      {task.status !== "redo_required" && (
                        <Badge className={`text-xs capitalize ${statusColors[task.status] || "bg-slate-100 text-slate-700"}`}>
                          {task.status.replace(/_/g, " ")}
                        </Badge>
                      )}
                      {task.priority && (
                        <Badge variant="outline" className="text-xs capitalize">{task.priority}</Badge>
                      )}
                      {task.assigned_to && (
                        <span className="text-xs text-muted-foreground">👤 {task.assigned_to}</span>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      ))}

      <TaskInfoPopup
        task={selectedTask}
        open={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        crew={crew}
      />
    </div>
  );
}