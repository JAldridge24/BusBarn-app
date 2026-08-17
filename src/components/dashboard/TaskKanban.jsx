import { useMemo } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { PHASE_COLORS } from "@/lib/phaseConfig";

const COLUMNS = [
  { id: "todo",         label: "To Do",        color: "bg-slate-100 text-slate-600" },
  { id: "in_progress",  label: "In Progress",  color: "bg-blue-100 text-blue-700" },
  { id: "review",       label: "Review",       color: "bg-amber-100 text-amber-700" },
  { id: "redo_required",label: "Redo Required",color: "bg-red-100 text-red-600 border border-red-400" },
  { id: "done",         label: "Done",         color: "bg-emerald-100 text-emerald-700" },
];

const priorityColors = {
  low: "bg-slate-100 text-slate-500",
  medium: "bg-blue-100 text-blue-600",
  high: "bg-orange-100 text-orange-600",
  urgent: "bg-red-100 text-red-600",
};

export default function TaskKanban({ tasks = [], builds = [], isReadOnly = false, onUpdateTask }) {
  // Only subtasks from active (non-archived) builds
  const activeBuildsIds = useMemo(
    () => new Set(builds.filter(b => !b.archived && b.status !== "completed").map(b => b.id)),
    [builds]
  );

  const buildMap = useMemo(() => {
    const map = {};
    builds.forEach(b => { map[b.id] = b; });
    return map;
  }, [builds]);

  const subtasks = useMemo(
    () => tasks.filter(t =>
      t.task_tier === "subtask" &&
      t.is_template !== true &&
      t.bus_build_id &&
      activeBuildsIds.has(t.bus_build_id)
    ),
    [tasks, activeBuildsIds]
  );

  const grouped = useMemo(() => {
    const map = {};
    COLUMNS.forEach(col => { map[col.id] = []; });
    subtasks.forEach(t => {
      if (map[t.status]) map[t.status].push(t);
      else map["todo"].push(t);
    });
    // Sort redo_required to top of their column
    if (map["redo_required"]) {
      map["redo_required"].sort((a, b) => {
        if (a.status === "redo_required" && b.status !== "redo_required") return -1;
        if (a.status !== "redo_required" && b.status === "redo_required") return 1;
        return 0;
      });
    }
    return map;
  }, [subtasks]);

  const handleDragEnd = (result) => {
    if (!result.destination || isReadOnly) return;
    const { draggableId, destination } = result;
    const newStatus = destination.droppableId;
    const task = subtasks.find(t => t.id === draggableId);
    if (task && task.status !== newStatus) {
      onUpdateTask(draggableId, { status: newStatus });
    }
  };

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-semibold">Task Board</h2>
        {isReadOnly && (
          <span className="text-xs text-muted-foreground italic">View only</span>
        )}
      </div>
      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="flex gap-3 overflow-x-auto pb-2 w-full">
          {COLUMNS.map(col => (
            <div key={col.id} className="flex-shrink-0 w-56 flex flex-col">
              <div className="flex items-center gap-2 mb-2">
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${col.color}`}>{col.label}</span>
                <span className="text-xs text-muted-foreground">{grouped[col.id].length}</span>
              </div>
              <Droppable droppableId={col.id} isDropDisabled={isReadOnly}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`rounded-xl p-1.5 transition-colors ${
                      snapshot.isDraggingOver && !isReadOnly ? "bg-primary/5" : "bg-muted/40"
                    }`}
                    style={{ height: 400, maxHeight: 400, overflowY: "auto", overflowX: "hidden", scrollbarWidth: "thin", scrollbarColor: "hsl(var(--border)) transparent" }}
                  >
                    <div className="space-y-2">
                      {grouped[col.id].map((task, index) => (
                        <Draggable
                          key={task.id}
                          draggableId={task.id}
                          index={index}
                          isDragDisabled={isReadOnly}
                        >
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                            >
                              <Card className={`p-2.5 shadow-sm text-xs border ${
                                task.status === "redo_required"
                                  ? "bg-red-50 border-red-400 animate-pulse"
                                  : task.status === "todo"
                                  ? "bg-slate-50 border-slate-200"
                                  : "border-0"
                              } ${snapshot.isDragging ? "shadow-lg rotate-1" : ""} ${isReadOnly ? "cursor-default" : "cursor-grab"}`}>
                                <p className={`font-medium text-foreground leading-snug line-clamp-2 mb-1.5 ${
                                  task.status === "done" ? "line-through opacity-60" : ""
                                } ${task.status === "redo_required" ? "text-red-700" : ""}`}>
                                  {task.status === "done" ? "✓ " : ""}{task.title}
                                </p>
                                {task.status === "redo_required" && (
                                  <>
                                    <Badge className="text-[9px] px-1 py-0 mb-1.5 bg-red-100 text-red-700 font-semibold">
                                      REDO REQUIRED
                                    </Badge>
                                    {task.redo_reason && (
                                      <p className="text-[10px] text-red-600 line-clamp-2 mb-1.5">{task.redo_reason}</p>
                                    )}
                                  </>
                                )}
                                <div className="flex items-center justify-between gap-1 flex-wrap">
                                   {task.priority && (
                                     <Badge className={`text-[10px] px-1.5 py-0 ${priorityColors[task.priority] || ""}`}>
                                       {task.priority}
                                     </Badge>
                                   )}
                                   {task.phase && PHASE_COLORS[task.phase] && (
                                      <Badge className={cn("text-[10px] py-0 font-semibold", PHASE_COLORS[task.phase].badge)}>
                                        {task.phase}
                                      </Badge>
                                    )}
                                   {buildMap[task.bus_build_id] && (
                                     <Link
                                       to={`/builds/${task.bus_build_id}`}
                                       className="text-[10px] text-muted-foreground hover:text-accent truncate max-w-[90px]"
                                       onClick={e => e.stopPropagation()}
                                     >
                                       {buildMap[task.bus_build_id].name}
                                     </Link>
                                   )}
                                 </div>
                                {task.assigned_to && (
                                  <p className="text-[10px] text-muted-foreground mt-1 truncate">👤 {task.assigned_to}</p>
                                )}
                              </Card>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                      {grouped[col.id].length === 0 && (
                        <p className="text-[11px] text-muted-foreground text-center py-4">No tasks</p>
                      )}
                    </div>
                  </div>
                )}
              </Droppable>
            </div>
          ))}
        </div>
      </DragDropContext>
    </div>
  );
}