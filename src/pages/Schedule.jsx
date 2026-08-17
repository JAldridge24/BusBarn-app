import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { addDays, differenceInDays, format, parseISO } from "date-fns";
import GanttChart from "@/components/schedule/GanttChart";
import GanttTaskModal from "@/components/schedule/GanttTaskModal";
import TaskInfoPopup from "@/components/builds/TaskInfoPopup";
import { useAuth } from "@/lib/AuthContext";

export default function Schedule() {
  const queryClient = useQueryClient();
  const [selectedTask, setSelectedTask] = useState(null);
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const { data: builds = [], isLoading: loadingBuilds } = useQuery({
    queryKey: ["builds"],
    queryFn: async () => {
      const allBuilds = await base44.entities.BusBuild.list();
      return allBuilds
        .filter(b => !b.archived)
        .sort((a, b) => {
          const numA = parseInt(a.name?.match(/\d+/)?.[0] || 0);
          const numB = parseInt(b.name?.match(/\d+/)?.[0] || 0);
          return numA - numB;
        });
    },
  });

  const { data: tasks = [], isLoading: loadingTasks } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => base44.entities.Task.list(),
  });

  const { data: crew = [] } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const res = await base44.functions.invoke('getAllUsers', {});
      return res.data.users || [];
    },
  });

  // Subscribe to real-time changes on both builds and tasks
  useEffect(() => {
    const unsubBuild = base44.entities.BusBuild.subscribe(() => {
      queryClient.invalidateQueries({ queryKey: ["builds"] });
    });
    const unsubTask = base44.entities.Task.subscribe(() => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    });
    return () => { unsubBuild(); unsubTask(); };
  }, [queryClient]);

  // Cascade auto-shift: when a task's end_date changes, shift all tasks that depend on it
  const cascadeShift = async (movedTaskId, newEndDate, allCurrentTasks) => {
    const endDate = typeof newEndDate === "string" ? parseISO(newEndDate) : newEndDate;
    const dependents = allCurrentTasks.filter(t => t.depends_on_id === movedTaskId && t.start_date);
    for (const dep of dependents) {
      const depStart = parseISO(dep.start_date);
      const depEnd = dep.end_date ? parseISO(dep.end_date) : addDays(depStart, 1);
      const duration = differenceInDays(depEnd, depStart);
      const newDepStart = addDays(endDate, 1);
      const newDepEnd = addDays(newDepStart, duration);
      await base44.entities.Task.update(dep.id, {
        start_date: format(newDepStart, "yyyy-MM-dd"),
        end_date: format(newDepEnd, "yyyy-MM-dd"),
      });
      // Recurse for any tasks that depend on this dependent
      await cascadeShift(dep.id, newDepEnd, allCurrentTasks);
    }
  };

  const updateTask = useMutation({
    mutationFn: async ({ id, ...data }) => {
      await base44.entities.Task.update(id, data);
      // If end_date changed, cascade shift dependents
      if (data.end_date) {
        await cascadeShift(id, data.end_date, tasks);
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tasks"] }),
  });

  const createTask = useMutation({
    mutationFn: (data) => base44.entities.Task.create(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tasks"] }),
  });

  const deleteTask = useMutation({
    mutationFn: async (id) => {
      // Cascade-delete all child subtasks first
      const children = tasks.filter(t => t.parent_task_id === id);
      await Promise.all(children.map(c => base44.entities.Task.delete(c.id)));
      await base44.entities.Task.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["kanban-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["my-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["gantt"] });
    },
  });

  const isLoading = loadingBuilds || loadingTasks;

  // When a master task card is "Add to Schedule" clicked — appends to the bottom
  const handleAddMasterTask = async (masterTask, subtasks, buildId, startDateStr, endDateStr) => {
    const startDate = parseISO(startDateStr);
    const endDate = endDateStr ? parseISO(endDateStr) : addDays(startDate, Math.max(subtasks.length * 2, 5));

    // Resolve true phase
    const subPhaseFreq = {};
    subtasks.forEach(s => { if (s.phase && s.phase !== "general") subPhaseFreq[s.phase] = (subPhaseFreq[s.phase] || 0) + 1; });
    const bestSubPhase = Object.entries(subPhaseFreq).sort((a, b) => b[1] - a[1])[0];
    const resolvedPhase = (masterTask.phase && masterTask.phase !== "general") ? masterTask.phase : (bestSubPhase?.[0] || "general");

    // Compute next sort_order — append after existing parents for this build
    const buildParents = tasks.filter(t => t.bus_build_id === buildId && t.task_tier === "parent" && !t.is_template);
    const maxSortOrder = buildParents.reduce((max, t) => Math.max(max, t.sort_order ?? 0), 0);
    const newSortOrder = maxSortOrder + 1;

    const newParent = await base44.entities.Task.create({
      title: masterTask.title,
      phase: resolvedPhase,
      task_tier: "parent",
      status: "todo",
      priority: masterTask.priority || "medium",
      bus_build_id: buildId,
      is_template: false,
      sort_order: newSortOrder,
      start_date: format(startDate, "yyyy-MM-dd"),
      end_date: format(endDate, "yyyy-MM-dd"),
    });

    // Create subtasks offset by 1 day each, with their own sort_order
    for (let i = 0; i < subtasks.length; i++) {
      const sub = subtasks[i];
      const subStart = addDays(startDate, i);
      const subEnd = addDays(subStart, 2);
      await base44.entities.Task.create({
        title: sub.title,
        description: sub.description || "",
        phase: (sub.phase && sub.phase !== "general") ? sub.phase : resolvedPhase,
        task_tier: "subtask",
        parent_task_id: newParent.id,
        status: "todo",
        priority: sub.priority || "medium",
        checklist: sub.checklist || [],
        bus_build_id: buildId,
        is_template: false,
        sort_order: i,
        start_date: format(subStart, "yyyy-MM-dd"),
        end_date: format(subEnd, "yyyy-MM-dd"),
      });
    }

    queryClient.invalidateQueries({ queryKey: ["tasks"] });
  };

  // Add a single sub-task template to a build, auto-nesting under matching parent if found
  const handleAddSubtask = async (template, buildId, parentId, startDateStr, endDateStr) => {
    const startDate = parseISO(startDateStr);
    const endDate = endDateStr ? parseISO(endDateStr) : addDays(startDate, 3);

    // Phase always comes directly from the template — no fallback
    const phase = template.phase;

    // If no explicit parentId chosen, try to find the first parent on this build with same phase
    let resolvedParentId = parentId;
    if (!resolvedParentId) {
      const matchingParent = tasks.find(
        t => t.bus_build_id === buildId &&
             t.task_tier === "parent" &&
             !t.is_template &&
             t.phase?.toLowerCase() === phase?.toLowerCase()
      );
      resolvedParentId = matchingParent?.id || null;
    }

    // Compute next sort_order under parent (or among flat tasks)
    const siblings = resolvedParentId
      ? tasks.filter(t => t.parent_task_id === resolvedParentId)
      : tasks.filter(t => t.bus_build_id === buildId && t.task_tier === "subtask" && !t.parent_task_id);
    const maxSortOrder = siblings.reduce((max, t) => Math.max(max, t.sort_order ?? 0), 0);

    await base44.entities.Task.create({
      title: template.title,
      description: template.description || "",
      phase,
      task_tier: "subtask",
      parent_task_id: resolvedParentId || "",
      status: "todo",
      priority: template.priority || "medium",
      checklist: template.checklist || [],
      bus_build_id: buildId,
      is_template: false,
      sort_order: maxSortOrder + 1,
      start_date: format(startDate, "yyyy-MM-dd"),
      end_date: format(endDate, "yyyy-MM-dd"),
    });

    queryClient.invalidateQueries({ queryKey: ["tasks"] });
  };

  // Persist reordered tasks (bulk sort_order update)
  const handleReorderTasks = async (reorderedTasks) => {
    await Promise.all(
      reorderedTasks.map((t, i) => base44.entities.Task.update(t.id, { sort_order: i }))
    );
    queryClient.invalidateQueries({ queryKey: ["tasks"] });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Master Schedule</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Drag tasks to set deadlines · see crew assignments across all builds
        </p>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-32">
          <div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" />
        </div>
      ) : (
        <GanttChart
          builds={builds}
          tasks={tasks}
          onUpdateTask={(id, data) => updateTask.mutate({ id, ...data })}
          onCreateTask={(data) => createTask.mutate(data)}
          onTaskClick={(task) => setSelectedTask(task)}
          onAddMasterTask={handleAddMasterTask}
          onAddSubtask={handleAddSubtask}
          onReorderTasks={handleReorderTasks}
          onResizePreview={(id, start_date, end_date) => {
            setSelectedTask(prev => prev?.id === id ? { ...prev, start_date, end_date } : prev);
          }}
          isReadOnly={!isAdmin}
        />
      )}

      {/* Admins get the full edit modal; users get a read-only info popup */}
      {isAdmin ? (
        <GanttTaskModal
          task={selectedTask}
          open={!!selectedTask}
          onClose={() => setSelectedTask(null)}
          onSave={(id, form) => updateTask.mutate({ id, ...form })}
          onDelete={(id) => { deleteTask.mutate(id); setSelectedTask(null); }}
          onUpdateTask={(id, data) => updateTask.mutate({ id, ...data })}
          builds={builds}
          crew={crew}
          allTasks={tasks}
        />
      ) : (
        selectedTask && (
          <TaskInfoPopup
            task={selectedTask}
            open={!!selectedTask}
            onClose={() => setSelectedTask(null)}
            crew={crew}
          />
        )
      )}
    </div>
  );
}