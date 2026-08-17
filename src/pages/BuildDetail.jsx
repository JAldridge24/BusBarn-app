import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ArrowLeft, Plus, Settings } from "lucide-react";
import PhaseTimeline from "@/components/builds/PhaseTimeline";
import ParentTaskGroup from "@/components/builds/ParentTaskGroup";
import TaskCard from "@/components/builds/TaskCard";
import TaskDetailSheet from "@/components/builds/TaskDetailSheet";
import TaskDetailSheetReadOnly from "@/components/builds/TaskDetailSheetReadOnly";
import SubtaskDetailSheet from "@/components/builds/SubtaskDetailSheet";
import SubtaskDetailSheetReadOnly from "@/components/builds/SubtaskDetailSheetReadOnly";
import NewBuildDialog from "@/components/builds/NewBuildDialog";
import BuildActionsMenu from "@/components/builds/BuildActionsMenu";
import CreateSubtaskDialog from "@/components/tasks/CreateSubtaskDialog";
import AddTaskToBuildDialog from "@/components/builds/AddTaskToBuildDialog";
import CloneLibrarySubtaskDialog from "@/components/builds/CloneLibrarySubtaskDialog";
import CrewBuildView from "@/components/builds/CrewBuildView";



export default function BuildDetail() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [activePhase, setActivePhase] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);

  // Real-time sync
  useEffect(() => {
    const unsubTask = base44.entities.Task.subscribe((event) => {
      if (!event.data || event.data.bus_build_id === id) {
        queryClient.invalidateQueries({ queryKey: ["tasks", id] });
      }
    });
    const unsubBuild = base44.entities.BusBuild.subscribe((event) => {
      if (!event.data || event.data.id === id) {
        queryClient.invalidateQueries({ queryKey: ["build", id] });
      }
    });
    return () => { unsubTask(); unsubBuild(); };
  }, [id, queryClient]);

  const [selectedTask, setSelectedTask] = useState(null);
  const [showCloneTask, setShowCloneTask] = useState(false);
  const [subtaskParent, setSubtaskParent] = useState(null);
  const [showAddLibrarySubtask, setShowAddLibrarySubtask] = useState(null);
  const [showEditBuild, setShowEditBuild] = useState(false);

  const { data: build, isLoading } = useQuery({
    queryKey: ["build", id],
    queryFn: () => base44.entities.BusBuild.filter({ id }),
    select: (data) => data[0],
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ["tasks", id],
    queryFn: () => base44.entities.Task.filter({ bus_build_id: id }),
  });

  const { data: crew = [] } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const res = await base44.functions.invoke('getAllUsers', {});
      return res.data.users || [];
    },
  });

  const { data: templates = [] } = useQuery({
    queryKey: ["templates"],
    queryFn: () => base44.entities.TaskTemplate.list(),
  });

  const { data: allTemplateTasks = [] } = useQuery({
    queryKey: ["allTemplateTasks"],
    queryFn: () => base44.entities.Task.filter({ is_template: true }),
    staleTime: 0,
  });

  const masterTasks = allTemplateTasks.filter(t => t.task_tier === "parent");
  const masterSubtasks = allTemplateTasks.filter(t => t.task_tier === "subtask");

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["tasks", id] });
    queryClient.invalidateQueries({ queryKey: ["tasks"] });
    queryClient.invalidateQueries({ queryKey: ["gantt"] });
    queryClient.invalidateQueries({ queryKey: ["tasks-bank-fresh"] });
    queryClient.invalidateQueries({ queryKey: ["kanban-tasks"] });
    queryClient.invalidateQueries({ queryKey: ["my-tasks"] });
  };

  const createTask = useMutation({
    mutationFn: (data) => base44.entities.Task.create({ ...data, bus_build_id: id }),
    onSuccess: invalidate,
  });

  const updateTask = useMutation({
    mutationFn: (data) => base44.entities.Task.update(data.id, data),
    onSuccess: invalidate,
  });

  const deleteTask = useMutation({
    mutationFn: async (taskId) => {
      // Cascade-delete all child subtasks first
      const children = tasks.filter(t => t.parent_task_id === taskId);
      await Promise.all(children.map(c => base44.entities.Task.delete(c.id)));
      await base44.entities.Task.delete(taskId);
    },
    onSuccess: invalidate,
  });

  const updateBuild = useMutation({
    mutationFn: (data) => base44.entities.BusBuild.update(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["build", id] }),
  });

  if (isLoading || !build) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  const isAdmin = currentUser?.role === "admin";
  const currentPhase = activePhase || build.current_phase || "general";

  // Build parent-to-subtasks map across all tasks (not just current phase)
  const allSubtasksByParent = {};
  tasks.filter(t => t.task_tier === "subtask").forEach(t => {
    if (t.parent_task_id) {
      if (!allSubtasksByParent[t.parent_task_id]) allSubtasksByParent[t.parent_task_id] = [];
      allSubtasksByParent[t.parent_task_id].push(t);
    }
  });

  // Filter subtasks for the currently selected phase — ALL statuses visible
  const phaseSubtasks = tasks.filter(t =>
    t.task_tier === "subtask" &&
    t.phase?.toLowerCase() === currentPhase?.toLowerCase()
  );
  const flatTasks = phaseSubtasks.filter(t => !t.parent_task_id);

  // Parents: either their own phase matches OR they have subtasks in this phase
  const parentIdsWithSubtasksInPhase = new Set(
    phaseSubtasks.filter(t => t.parent_task_id).map(t => t.parent_task_id)
  );
  const parents = tasks.filter(t =>
    t.task_tier === "parent" &&
    (t.phase?.toLowerCase() === currentPhase?.toLowerCase() || parentIdsWithSubtasksInPhase.has(t.id))
  );

  // Build subtasks-by-parent map for the current phase only
  const subtasksByParent = {};
  parents.forEach(p => { subtasksByParent[p.id] = []; });
  phaseSubtasks.forEach(t => {
    if (t.parent_task_id && subtasksByParent[t.parent_task_id] !== undefined) {
      subtasksByParent[t.parent_task_id].push(t);
    }
  });

  const totalTasks = phaseSubtasks.length;
  const doneTasks = phaseSubtasks.filter(t => t.status === "done").length;
  // Phase has content if there are subtasks OR parent-tier tasks assigned to it
  const phaseHasContent = parents.length > 0 || flatTasks.length > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link to="/builds">
          <Button variant="ghost" size="icon" className="shrink-0">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold tracking-tight truncate">{build.name}</h1>
          <div className="flex items-center gap-2 mt-1">
            {build.client && <span className="text-sm text-muted-foreground">{build.client}</span>}
            {build.bus_type && <Badge variant="outline" className="text-xs">{build.bus_type}</Badge>}
          </div>
        </div>
        {isAdmin && (
          <>
            <Button variant="outline" size="icon" onClick={() => setShowEditBuild(true)}>
              <Settings className="w-4 h-4" />
            </Button>
            <BuildActionsMenu build={build} tasks={tasks} currentUser={currentUser} redirectOnDelete />
          </>
        )}
      </div>

      <PhaseTimeline
        currentPhase={build.current_phase}
        activePhase={currentPhase}
        onPhaseClick={setActivePhase}
        tasks={tasks}
      />

      {/* Header row with Add Task button */}
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold capitalize">{currentPhase} Tasks <span className="text-muted-foreground font-normal text-sm">({doneTasks}/{totalTasks} done)</span></h2>
        {isAdmin && (
          <Button size="sm" className="gap-1.5" onClick={() => setShowCloneTask(true)}>
            <Plus className="w-3.5 h-3.5" />
            Add Task
          </Button>
        )}
      </div>

      {/* Single-phase task list */}
      {!phaseHasContent ? (
        <div className="text-center py-12 text-muted-foreground bg-card rounded-xl">
          <p className="text-sm">No tasks in this phase yet</p>
          {isAdmin && (
            <Button size="sm" variant="link" className="mt-1" onClick={() => setShowCloneTask(true)}>
              Add task from library
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {parents.map(parent => (
            <ParentTaskGroup
              key={parent.id}
              parentTask={parent}
              subtasks={subtasksByParent[parent.id] || []}
              onEditParent={(t) => setSelectedTask(t)}
              onDeleteParent={(taskId) => deleteTask.mutate(taskId)}
              onAddSubtask={(parent) => setSubtaskParent(parent)}
              onEditSubtask={(t) => setSelectedTask(t)}
              onAddLibrarySubtask={(parent) => setShowAddLibrarySubtask(parent)}
              isReadOnly={!isAdmin}
            />
          ))}
          {flatTasks.length > 0 && (
            <div className="space-y-2">
              {flatTasks.map(task => (
                <TaskCard key={task.id} task={task} onClick={setSelectedTask} isReadOnly={!isAdmin} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Task detail sheets */}
      {selectedTask?.id && (
        isAdmin ? (
          selectedTask.task_tier === "parent" ? (
            <TaskDetailSheet
              task={selectedTask}
              open={!!selectedTask}
              onClose={() => setSelectedTask(null)}
              onSave={(data) => updateTask.mutate(data)}
              onDelete={(taskId) => deleteTask.mutate(taskId)}
              crewMembers={crew}
            />
          ) : (
            <SubtaskDetailSheet
              task={selectedTask}
              parentTask={selectedTask.parent_task_id ? tasks.find(t => t.id === selectedTask.parent_task_id) : null}
              open={!!selectedTask}
              onClose={() => setSelectedTask(null)}
              onSave={(data) => updateTask.mutate(data)}
              onDelete={(taskId) => deleteTask.mutate(taskId)}
              crewMembers={crew}
              currentUser={currentUser}
            />
          )
        ) : (
          selectedTask.task_tier === "parent" ? (
            <TaskDetailSheetReadOnly
              task={selectedTask}
              open={!!selectedTask}
              onClose={() => setSelectedTask(null)}
              crewMembers={crew}
            />
          ) : (
            <SubtaskDetailSheetReadOnly
              task={selectedTask}
              parentTask={selectedTask.parent_task_id ? tasks.find(t => t.id === selectedTask.parent_task_id) : null}
              open={!!selectedTask}
              onClose={() => setSelectedTask(null)}
              crewMembers={crew}
              currentUser={currentUser}
              onSave={(updatedTask) => updateTask.mutate(updatedTask)}
            />
          )
        )
      )}

      {isAdmin && (
        <>
          <AddTaskToBuildDialog
            open={showCloneTask}
            onClose={() => setShowCloneTask(false)}
            buildId={id}
            buildName={build?.name}
            masterTasks={masterTasks}
            allTemplateTasks={allTemplateTasks}
            crew={crew}
            onSuccess={invalidate}
          />

          <CreateSubtaskDialog
            open={!!subtaskParent}
            onClose={() => setSubtaskParent(null)}
            parentTask={subtaskParent}
            crewMembers={crew}
            templates={templates}
            onSave={async (data) => {
              createTask.mutate(data);
              await base44.entities.Task.create({
                ...data,
                bus_build_id: "",
                is_template: true,
                parent_task_id: "",
              });
            }}
          />

          <CloneLibrarySubtaskDialog
            open={!!showAddLibrarySubtask}
            onClose={() => setShowAddLibrarySubtask(null)}
            parentTask={showAddLibrarySubtask}
            librarySubtasks={masterSubtasks}
            buildId={id}
            onSuccess={invalidate}
          />
        </>
      )}

      {showEditBuild && (
        <NewBuildDialog
          open={showEditBuild}
          onClose={() => setShowEditBuild(false)}
          onSave={(data) => updateBuild.mutate(data)}
          build={build}
        />
      )}
    </div>
  );
}