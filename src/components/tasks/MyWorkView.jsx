import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClipboardList, CalendarDays, AlertTriangle, CheckCircle2, ChevronDown, ChevronRight } from "lucide-react";
import { parseISO, isValid, differenceInDays, format } from "date-fns";
import { cn } from "@/lib/utils";
import { PHASE_COLORS } from "@/lib/phaseConfig";
import SubtaskDetailSheetReadOnly from "@/components/builds/SubtaskDetailSheetReadOnly";
import { useTranslation } from "react-i18next";

const today = new Date();
today.setHours(0, 0, 0, 0);

const statusColors = {
  todo:         "bg-slate-100 text-slate-600",
  in_progress:  "bg-blue-100 text-blue-700",
  review:       "bg-violet-100 text-violet-700",
  done:         "bg-emerald-100 text-emerald-700",
  redo_required:"bg-red-100 text-red-700",
};

function getDaysLabel(task) {
  const end = task.end_date ? parseISO(task.end_date) : null;
  if (!end || !isValid(end)) return null;
  const diff = differenceInDays(end, today);
  if (diff < 0) return { text: `${Math.abs(diff)}d overdue`, urgent: true };
  if (diff === 0) return { text: "Due today", urgent: true };
  if (diff <= 3) return { text: `Due in ${diff}d`, urgent: false, soon: true };
  return { text: `Due ${format(end, "MMM d")}`, urgent: false, soon: false };
}

function TaskCard({ task, build, onOpen, onComplete, completing }) {
  const { t } = useTranslation();
  const daysLabel = getDaysLabel(task);
  const checklistTotal = (task.checklist || []).length;
  const checklistDone = (task.checklist || []).filter(c => c.done).length;
  const allDone = checklistTotal > 0 && checklistDone === checklistTotal;
  const isRedoRequired = task.status === "redo_required";

  return (
    <Card className={cn(
      "p-4 shadow-sm flex items-center gap-4",
      isRedoRequired && "border-2 border-red-500 bg-red-50",
      !isRedoRequired && (daysLabel?.urgent ? "border-l-4 border-l-red-500 border-0" : "border-0")
    )}>
      <div className="shrink-0 w-14 h-14 rounded-xl bg-primary/10 flex flex-col items-center justify-center text-center">
        <span className="text-[9px] text-muted-foreground uppercase tracking-wider">Bus</span>
        <span className="text-sm font-bold text-primary leading-tight">
          {build?.name?.match(/\d+/)?.[0] || "—"}
        </span>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className={cn("font-semibold text-sm truncate", isRedoRequired && "text-red-700")}>{task.title}</p>
          {isRedoRequired && (
            <span className="shrink-0 text-[10px] font-bold text-red-700 bg-red-200 px-1.5 py-0.5 rounded whitespace-nowrap">
              {t("label.urgent_redo")}
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground truncate mt-0.5">{build?.name}</p>
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
           {isRedoRequired && (
             <Badge className="text-[10px] px-1.5 py-0 bg-red-100 text-red-700 font-semibold">
               {t("label.redo_required_badge")}
             </Badge>
           )}
           {task.redo_reason && (
             <span className="text-xs text-red-600 line-clamp-1">{task.redo_reason}</span>
           )}
           {!isRedoRequired && (
             <Badge className={cn("text-[10px] px-1.5 py-0", statusColors[task.status])}>
               {t(`status.${task.status}`) || task.status}
             </Badge>
           )}
           {task.phase && (
             <Badge className={cn("text-[10px] py-0 font-semibold", PHASE_COLORS[task.phase].badge)}>
               {t(`phase.${task.phase}`)}
             </Badge>
           )}
          {daysLabel && (
            <span className={cn(
              "text-[10px] flex items-center gap-1 font-medium",
              daysLabel.urgent ? "text-red-600" : daysLabel.soon ? "text-amber-600" : "text-muted-foreground"
            )}>
              {daysLabel.urgent && <AlertTriangle className="w-3 h-3" />}
              {!daysLabel.urgent && <CalendarDays className="w-3 h-3" />}
              {daysLabel.text}
            </span>
          )}
          {checklistTotal > 0 && (
            <span className={cn("text-[10px]", allDone ? "text-emerald-600 font-medium" : "text-muted-foreground")}>
              ✓ {checklistDone}/{checklistTotal}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5 shrink-0">
        <Button size="sm" variant="outline" className="gap-1.5 h-7 text-xs" onClick={onOpen}>
          <ClipboardList className="w-3.5 h-3.5" />
          {t("btn.checklist")}
        </Button>
        {allDone && (
          <Button
            size="sm"
            className="gap-1.5 h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
            onClick={onComplete}
            disabled={completing}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {completing ? t("btn.saving") : t("btn.complete")}
          </Button>
        )}
      </div>
    </Card>
  );
}

export default function MyWorkView({ currentUser }) {
  const { t } = useTranslation();
  const [openTask, setOpenTask] = useState(null);
  const [completingId, setCompletingId] = useState(null);
  const [showCompleted, setShowCompleted] = useState(false);
  const queryClient = useQueryClient();

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => base44.entities.Task.list(),
  });

  const { data: builds = [] } = useQuery({
    queryKey: ["builds"],
    queryFn: () => base44.entities.BusBuild.list(),
  });

  const { data: crew = [] } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const res = await base44.functions.invoke('getAllUsers', {});
      return res.data.users || [];
    },
  });

  const updateTask = useMutation({
    mutationFn: (data) => base44.entities.Task.update(data.id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tasks"] }),
  });

  // Real-time subscription — instantly reflects checklist changes from other users
  useEffect(() => {
    const unsub = base44.entities.Task.subscribe(() => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    });
    return unsub;
  }, [queryClient]);

  const myName = currentUser?.display_name || currentUser?.full_name || "";

  const activeBuilds = builds.filter(b => !b.archived && b.status !== "completed");
  const activeBuildIds = new Set(activeBuilds.map(b => b.id));

  const mySubtasks = tasks.filter(t =>
    t.task_tier === "subtask" &&
    !t.is_template &&
    myName &&
    t.assigned_to &&
    t.assigned_to.split(",").map(s => s.trim()).includes(myName) &&
    activeBuildIds.has(t.bus_build_id)
  );

  const activeTasks = mySubtasks
    .filter(t => t.status !== "done" && t.status !== "review")
    .sort((a, b) => {
      // Redo Required tasks always come first
      if (a.status === "redo_required" && b.status !== "redo_required") return -1;
      if (a.status !== "redo_required" && b.status === "redo_required") return 1;
      // Then sort by start date
      if (!a.start_date && !b.start_date) return 0;
      if (!a.start_date) return 1;
      if (!b.start_date) return -1;
      return parseISO(a.start_date) - parseISO(b.start_date);
    });

  const completedTasks = mySubtasks
    .filter(t => t.status === "done")
    .sort((a, b) => new Date(b.updated_date) - new Date(a.updated_date));

  // Keep openTask in sync with live task data (real-time checklist updates)
  const liveOpenTask = openTask ? (tasks.find(t => t.id === openTask.id) || openTask) : null;

  const openTaskParent = liveOpenTask ? tasks.find(t => t.id === liveOpenTask.parent_task_id) : null;
  // Prerequisite = the parent task, or a depends_on task if set
  const openTaskPrerequisite = liveOpenTask
    ? (liveOpenTask.depends_on_id ? tasks.find(t => t.id === liveOpenTask.depends_on_id) : openTaskParent)
    : null;

  const handleComplete = async (task) => {
    // If admin, go straight to done. If crew, move to review for admin approval.
    const isAdmin = currentUser?.role === "admin";
    const newStatus = isAdmin ? "done" : "review";
    setCompletingId(task.id);
    await updateTask.mutateAsync({ id: task.id, status: newStatus });
    setCompletingId(null);
  };

  const handleOpenTask = (task) => {
    // Auto-advance todo → in_progress when a crew member opens their task
    if (task.status === "todo") {
      updateTask.mutate({ id: task.id, status: "in_progress" });
      setOpenTask({ ...task, status: "in_progress" });
    } else {
      setOpenTask(task);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map(i => <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />)}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Active Tasks */}
      {activeTasks.length === 0 ? (
        <div className="text-center py-20 border-2 border-dashed border-border rounded-xl text-muted-foreground">
          <ClipboardList className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="font-medium">{t("label.all_caught_up")}</p>
          <p className="text-sm mt-1">{t("label.no_active_tasks")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {activeTasks.map(task => (
            <TaskCard
              key={task.id}
              task={task}
              build={builds.find(b => b.id === task.bus_build_id)}
              onOpen={() => handleOpenTask(task)}
              onComplete={() => handleComplete(task)}
              completing={completingId === task.id}
            />
          ))}
        </div>
      )}

      {/* Completed Tasks — collapsed by default */}
      {completedTasks.length > 0 && (
        <div className="pt-2 border-t border-border">
          <button
            onClick={() => setShowCompleted(v => !v)}
            className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors py-2"
          >
            {showCompleted ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            {t("label.completed")} ({completedTasks.length})
          </button>
          {showCompleted && (
            <div className="space-y-2 mt-1">
              {completedTasks.map(task => {
                const build = builds.find(b => b.id === task.bus_build_id);
                return (
                  <Card key={task.id} className="p-3 border-0 shadow-sm flex items-center gap-3 opacity-60">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium line-through text-muted-foreground truncate">{task.title}</p>
                      <p className="text-xs text-muted-foreground truncate">{build?.name}</p>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {liveOpenTask && (
        <SubtaskDetailSheetReadOnly
          task={liveOpenTask}
          parentTask={openTaskParent}
          prerequisiteTask={openTaskPrerequisite}
          open={!!liveOpenTask}
          onClose={() => setOpenTask(null)}
          crewMembers={crew}
          currentUser={currentUser}
          onSave={(updatedTask) => updateTask.mutate({ id: liveOpenTask.id, ...updatedTask })}
        />
      )}
    </div>
  );
}