import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PHASE_ORDER } from "@/lib/phaseConfig";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Pencil } from "lucide-react";
import MasterTaskCard from "@/components/tasks/MasterTaskCard";
import CreateMasterTaskDialog from "@/components/tasks/CreateMasterTaskDialog";
import AddSubtaskDialog from "@/components/tasks/AddSubtaskDialog";
import QuickAddSubtaskDialog from "@/components/tasks/QuickAddSubtaskDialog";
import EditSubtaskDialog from "@/components/tasks/EditSubtaskDialog";
import MyWorkView from "@/components/tasks/MyWorkView";

export default function Tasks() {
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);
  const [editingParent, setEditingParent] = useState(null);
  const [addingSubtaskParent, setAddingSubtaskParent] = useState(null);
  const [showQuickAddSubtask, setShowQuickAddSubtask] = useState(false);
  const [showGlobalPool, setShowGlobalPool] = useState(false);
  const [editingSubtask, setEditingSubtask] = useState(null);
  const queryClient = useQueryClient();

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => base44.entities.Task.list("-created_date"),
  });

  const { data: templates = [] } = useQuery({
    queryKey: ["templates"],
    queryFn: () => base44.entities.TaskTemplate.list(),
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["tasks"] });
    queryClient.invalidateQueries({ queryKey: ["tasks-bank-fresh"] });
    queryClient.invalidateQueries({ queryKey: ["allTemplateTasks"] });
  };

  const createTask = useMutation({
    mutationFn: (data) => base44.entities.Task.create(data),
    onSuccess: invalidateAll,
  });

  const updateTask = useMutation({
    mutationFn: (data) => base44.entities.Task.update(data.id, data),
    onSuccess: invalidateAll,
  });

  const deleteTask = useMutation({
    mutationFn: (id) => base44.entities.Task.delete(id),
    onSuccess: invalidateAll,
  });

  // Master parent tasks (library templates) — sorted alphabetically
  const masterParents = tasks
    .filter(t => t.task_tier === "parent" && t.is_template)
    .sort((a, b) => a.title.localeCompare(b.title));

  // All library subtasks (regardless of parent association)
  const allLibrarySubtasks = tasks.filter(t => t.task_tier === "subtask" && t.is_template);

  // Subtasks for each parent — sorted by sort_order
  const subtasksByParent = {};
  masterParents.forEach(parent => {
    subtasksByParent[parent.id] = tasks
      .filter(t => t.task_tier === "subtask" && t.parent_task_id === parent.id && t.is_template)
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  });

  const handleSaveParent = async (data, subtaskIdsToLink = [], onError) => {
    try {
      if (data.id) {
        await base44.entities.Task.update(data.id, {
          title: data.title,
          task_tier: "parent",
          is_template: true,
          bus_build_id: null,
        });
        invalidateAll();
      } else {
        // Derive phase from linked subtasks — pick the most common specific phase, never default to general
        const linkedSubs = allLibrarySubtasks.filter(s => subtaskIdsToLink.includes(s.id));
        const phaseFreq = {};
        linkedSubs.forEach(s => { if (s.phase && s.phase !== "general") phaseFreq[s.phase] = (phaseFreq[s.phase] || 0) + 1; });
        const derivedPhase = Object.entries(phaseFreq).sort((a, b) => b[1] - a[1])[0]?.[0] || "general";

        const newParent = await base44.entities.Task.create({
          title: data.title,
          task_tier: "parent",
          status: "todo",
          priority: "medium",
          is_template: true,
          bus_build_id: null,
          phase: derivedPhase,
        });
        await Promise.all(
          subtaskIdsToLink.map(id =>
            base44.entities.Task.update(id, { parent_task_id: newParent.id })
          )
        );
        invalidateAll();
      }
      setEditingParent(null);
    } catch (err) {
      if (onError) onError(err.message || "Save failed. Please try again.");
    }
  };

  const handleAddSubtask = async (data) => {
    const subtaskPhase = data.phase || "general";
    await base44.entities.Task.create({
      ...data,
      phase: subtaskPhase,
      parent_task_id: addingSubtaskParent.id,
      task_tier: "subtask",
      status: "todo",
      is_template: true,
    });

    // Re-derive parent phase from ALL subtasks (including new one) — never stay on "general" if specifics exist
    const existingSubs = subtasksByParent[addingSubtaskParent.id] || [];
    const allSubPhases = [...existingSubs.map(s => s.phase), subtaskPhase].filter(p => p && p !== "general");
    if (allSubPhases.length > 0) {
      const freq = {};
      allSubPhases.forEach(p => { freq[p] = (freq[p] || 0) + 1; });
      const dominantPhase = Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0];
      if (addingSubtaskParent.phase !== dominantPhase) {
        await base44.entities.Task.update(addingSubtaskParent.id, { phase: dominantPhase });
      }
    }

    invalidateAll();
    setAddingSubtaskParent(null);
  };

  const handleDeleteParent = (id) => {
    // Delete parent and all subtasks
    const subtasks = subtasksByParent[id] || [];
    subtasks.forEach(st => deleteTask.mutate(st.id));
    deleteTask.mutate(id);
  };

  const handleUnlinkSubtask = (id) => {
    // Remove the parent association but keep the subtask in the library
    updateTask.mutate({
      id,
      parent_task_id: "",
    });
  };

  const handleDeleteSubtask = (id) => {
    deleteTask.mutate(id);
  };

  // Reorder library subtasks by writing sort_order, then sync order to all scheduled copies under the same parent
  const handleReorderSubtasks = async (parentId, reorderedSubs) => {
    // 1. Save sort_order on every library subtask
    await Promise.all(
      reorderedSubs.map((sub, idx) =>
        base44.entities.Task.update(sub.id, { sort_order: idx })
      )
    );

    // 2. Find all scheduled (non-template) parent copies for this master parent
    const masterParentRecord = masterParents.find(p => p.id === parentId);
    if (!masterParentRecord) { invalidateAll(); return; }

    const scheduledParents = tasks.filter(
      t => t.task_tier === "parent" && !t.is_template && t.title === masterParentRecord.title
    );

    // 3. For each scheduled parent, reorder its subtasks to match the new library order
    await Promise.all(
      scheduledParents.map(async (scheduledParent) => {
        const scheduledSubs = tasks.filter(
          t => t.task_tier === "subtask" && !t.is_template && t.parent_task_id === scheduledParent.id
        );
        // Match scheduled subtasks to library order by title
        const ordered = reorderedSubs
          .map(libSub => scheduledSubs.find(s => s.title === libSub.title))
          .filter(Boolean);
        // Any unmatched scheduled subs go at the end
        const unmatched = scheduledSubs.filter(s => !ordered.includes(s));
        const finalOrder = [...ordered, ...unmatched];
        await Promise.all(
          finalOrder.map((sub, idx) =>
            base44.entities.Task.update(sub.id, { sort_order: idx })
          )
        );
      })
    );

    invalidateAll();
  };

  // Updates the library record AND syncs title/checklist to all non-completed scheduled copies
  const handleSaveSubtask = async (data) => {
    await base44.entities.Task.update(data.id, data);

    // Sync title and checklist to all scheduled (non-template) copies that aren't done
    const syncFields = {};
    if (editingSubtask && data.title !== editingSubtask.title) syncFields.title = data.title;
    if (data.checklist) syncFields.checklist = data.checklist;
    if (Object.keys(syncFields).length > 0) {
      const scheduledCopies = tasks.filter(
        t => !t.is_template && t.status !== "done" && t.title === (editingSubtask?.title || data.title)
      );
      await Promise.all(scheduledCopies.map(t => base44.entities.Task.update(t.id, syncFields)));
    }

    // Re-sync parent task phase if this subtask has a parent and its phase changed
    if (data.parent_task_id && data.phase !== editingSubtask?.phase) {
      const siblingPhases = tasks
        .filter(t => t.task_tier === "subtask" && t.is_template && t.parent_task_id === data.parent_task_id && t.id !== data.id)
        .map(t => t.phase);
      const allPhases = [...siblingPhases, data.phase].filter(p => p && p !== "general");
      if (allPhases.length > 0) {
        const freq = {};
        allPhases.forEach(p => { freq[p] = (freq[p] || 0) + 1; });
        const dominantPhase = Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0];
        const parent = masterParents.find(p => p.id === data.parent_task_id);
        if (parent && parent.phase !== dominantPhase) {
          await base44.entities.Task.update(data.parent_task_id, { phase: dominantPhase });
        }
      }
    }

    invalidateAll();
    setEditingSubtask(null);
  };

  const handleQuickAddSubtask = async (data) => {
    let parentId = data.parentTaskId;
    
    // If no parent selected, create or find "General Sub-Tasks"
    if (!parentId) {
      let generalParent = masterParents.find(p => p.title === "General Sub-Tasks");
      if (!generalParent) {
        const newParent = await base44.entities.Task.create({
          title: "General Sub-Tasks",
          phase: "general",
          task_tier: "parent",
          status: "todo",
          priority: "medium",
          is_template: true,
        });
        parentId = newParent.id;
        invalidateAll();
      } else {
        parentId = generalParent.id;
      }
    }

    // Resolve phase: template phase > parent phase > general
    const parentTask = masterParents.find(p => p.id === parentId);
    const resolvedPhase = data.phase || parentTask?.phase || "general";

    await base44.entities.Task.create({
      title: data.title,
      checklist: data.checklist || [],
      parent_task_id: parentId,
      task_tier: "subtask",
      status: "todo",
      is_template: true,
      phase: resolvedPhase,
    });
    invalidateAll();
    setShowQuickAddSubtask(false);
  };

  const isAdmin = currentUser?.role === "admin";

  // While we don't know the user yet, render nothing (avoids flash)
  if (!currentUser) return null;

  // Non-admin crew view
  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Work</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Your active tasks across all current bus builds
          </p>
        </div>
        <MyWorkView currentUser={currentUser} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Master Task Library</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Blueprint templates for your shop processes
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <Button onClick={() => setEditingParent({})} className="gap-2">
            <Plus className="w-4 h-4" />
            New Master Task
          </Button>
          <Button variant="outline" onClick={() => setShowQuickAddSubtask(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            New Sub-Task
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => <div key={i} className="h-44 rounded-xl bg-muted animate-pulse" />)}
        </div>
      ) : masterParents.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <p className="text-lg font-medium">No master tasks yet</p>
          <p className="text-sm mt-1">Create task templates to build your shop library</p>
          <Button className="mt-4" onClick={() => setEditingParent({})}>
            Create First Master Task
          </Button>
        </div>
      ) : (
        <div className="space-y-8">
          {PHASE_ORDER.map(phase => {
            // Each master task appears in exactly one phase section — its own phase.
            const phaseParents = masterParents.filter(parent => (parent.phase || "general") === phase);
            if (phaseParents.length === 0) return null;
            return (
              <div key={phase}>
                <h2 className="text-base font-semibold capitalize mb-3 text-muted-foreground uppercase tracking-wide text-xs">{phase}</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {phaseParents.map(parent => (
                    <MasterTaskCard
                      key={parent.id}
                      task={parent}
                      subtasks={subtasksByParent[parent.id] || []}
                      templates={templates}
                      onEdit={() => setEditingParent(parent)}
                      onAddSubtask={() => setAddingSubtaskParent(parent)}
                      onDeleteParent={() => handleDeleteParent(parent.id)}
                      onUnlinkSubtask={handleUnlinkSubtask}
                      onDeleteSubtask={handleDeleteSubtask}
                      onEditSubtask={setEditingSubtask}
                      onReorderSubtasks={(reordered) => handleReorderSubtasks(parent.id, reordered)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editingParent !== null && (
        <CreateMasterTaskDialog
          task={editingParent}
          open
          onClose={() => setEditingParent(null)}
          onSave={handleSaveParent}
          allLibrarySubtasks={allLibrarySubtasks}
        />
      )}

      {addingSubtaskParent && (
        <AddSubtaskDialog
          parentTask={addingSubtaskParent}
          templates={templates}
          open
          onClose={() => setAddingSubtaskParent(null)}
          onSave={handleAddSubtask}
        />
      )}

      <EditSubtaskDialog
        open={!!editingSubtask}
        onClose={() => setEditingSubtask(null)}
        subtask={editingSubtask}
        masterParents={masterParents}
        templates={templates}
        onSave={handleSaveSubtask}
      />

      {showQuickAddSubtask && (
         <QuickAddSubtaskDialog
          masterParents={masterParents}
          templates={templates}
          open
          onClose={() => setShowQuickAddSubtask(false)}
          onSave={handleQuickAddSubtask}
        />
      )}

      {/* Global Sub-Task Pool Toggle */}
      <div className="flex justify-center">
        <Button variant="outline" onClick={() => setShowGlobalPool(!showGlobalPool)} className="gap-2">
          {showGlobalPool ? "Hide" : "Show"} Global Sub-Task Pool
        </Button>
      </div>

      {/* Global Sub-Task Pool */}
      {showGlobalPool && (
        <div className="space-y-3 border-t pt-6">
          <h2 className="text-xl font-bold tracking-tight">Global Sub-Task Pool</h2>
          <p className="text-muted-foreground text-sm">
            All sub-tasks in your library, including those linked to Master Tasks
          </p>
          {allLibrarySubtasks.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <p className="text-sm">No sub-tasks yet</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {allLibrarySubtasks.map(subtask => (
                  <div key={subtask.id} className="rounded-lg border bg-card p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-semibold text-sm flex-1 min-w-0">{subtask.title}</h4>
                      <div className="flex gap-1 shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="w-6 h-6 text-muted-foreground hover:text-foreground"
                          onClick={() => setEditingSubtask(subtask)}
                        >
                          <Pencil className="w-3 h-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="w-6 h-6 text-destructive hover:text-destructive"
                          onClick={() => handleDeleteSubtask(subtask.id)}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  {subtask.description && (
                    <p className="text-xs text-muted-foreground">{subtask.description}</p>
                  )}
                  {subtask.checklist && subtask.checklist.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {subtask.checklist.length} checklist item{subtask.checklist.length !== 1 ? "s" : ""}
                    </p>
                  )}
                  {subtask.parent_task_id && masterParents.find(p => p.id === subtask.parent_task_id) && (
                    <p className="text-xs font-medium text-accent">
                      → {masterParents.find(p => p.id === subtask.parent_task_id)?.title}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      </div>
      );
      }