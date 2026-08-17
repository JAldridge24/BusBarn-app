import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { ChevronUp, ChevronDown, GripVertical, Library, Search, Plus, ListChecks } from "lucide-react";
import { cn } from "@/lib/utils";
import { PHASE_COLORS, PHASE_ORDER } from "@/lib/phaseConfig";
import AddToScheduleDialog from "./AddToScheduleDialog";
import AddSubtaskToScheduleDialog from "./AddSubtaskToScheduleDialog";

export default function TaskBank({ builds = [], tasks = [], onAddMasterTask, onAddSubtask }) {
  const [open, setOpen] = useState(true);
  const [masterSectionOpen, setMasterSectionOpen] = useState(false);
  const [subtaskSectionOpen, setSubtaskSectionOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [addDialog, setAddDialog] = useState(null);
  const [subtaskDialog, setSubtaskDialog] = useState(null); // { template }

  // Use a dedicated query key + no stale time so TaskBank always reflects latest DB state
  const { data: allTasks = [] } = useQuery({
    queryKey: ["tasks-bank-fresh"],
    queryFn: () => base44.entities.Task.list(),
    staleTime: 0,
    refetchOnMount: "always",
  });

  const { data: templates = [] } = useQuery({
    queryKey: ["templates"],
    queryFn: () => base44.entities.TaskTemplate.list(),
    staleTime: 0,
    refetchOnMount: "always",
  });

  const masterTasks = useMemo(
    () => allTasks.filter(t => t.task_tier === "parent" && t.is_template),
    [allTasks]
  );

  const subtasksByParent = useMemo(() => {
    const map = {};
    masterTasks.forEach(p => { map[p.id] = []; });
    allTasks.forEach(t => {
      if (t.task_tier === "subtask" && t.is_template && t.parent_task_id && map[t.parent_task_id] !== undefined) {
        map[t.parent_task_id].push(t);
      }
    });
    return map;
  }, [masterTasks, allTasks]);

  // Returns ALL unique non-general phases for a master task (own phase + all subtask phases).
  // A master task with mixed subtask phases (e.g. exterior + plumbing) will appear under both groups.
  const resolvedMasterPhases = useMemo(() => {
    const resolved = {};
    masterTasks.forEach(p => {
      const subs = subtasksByParent[p.id] || [];
      const phases = new Set();
      if (p.phase && p.phase !== "general") phases.add(p.phase);
      subs.forEach(s => { if (s.phase && s.phase !== "general") phases.add(s.phase); });
      if (phases.size === 0) phases.add(p.phase || "general");
      resolved[p.id] = [...phases];
    });
    return resolved;
  }, [masterTasks, subtasksByParent]);

  const handleDragStart = (e, template) => {
    e.dataTransfer.setData("application/task-template", JSON.stringify({
      templateId: template.id,
      title: template.title,
      description: template.description || "",
      phase: template.phase,          // always carry exact phase — no fallback
      priority: template.priority || "medium",
      checklist: template.checklist || [],
    }));
    e.dataTransfer.effectAllowed = "copy";
  };

  // Group and sort by PHASE_ORDER for consistent ordering
  const groupByPhase = (items) => {
    const query = search.trim().toLowerCase();
    const filtered = query
      ? items.filter(t => t.title.toLowerCase().includes(query) || (t.phase || "").toLowerCase().includes(query))
      : items;
    const sorted = [...filtered].sort((a, b) => a.title.localeCompare(b.title));
    const groups = {};
    sorted.forEach(t => {
      const key = t.phase || "general";
      if (!groups[key]) groups[key] = [];
      groups[key].push(t);
    });
    // Return in PHASE_ORDER order, then any unknowns
    const ordered = {};
    PHASE_ORDER.forEach(k => { if (groups[k]) ordered[k] = groups[k]; });
    Object.keys(groups).forEach(k => { if (!ordered[k]) ordered[k] = groups[k]; });
    return ordered;
  };

  // Expand master tasks: one entry per phase they belong to so mixed-phase tasks appear in all groups.
  const groupedMasters = useMemo(() => {
    const query = search.trim().toLowerCase();
    const expanded = [];
    masterTasks.forEach(t => {
      const phases = resolvedMasterPhases[t.id] || [t.phase || "general"];
      phases.forEach(ph => expanded.push({ ...t, _groupPhase: ph }));
    });
    const filtered = query
      ? expanded.filter(t => t.title.toLowerCase().includes(query) || t._groupPhase.toLowerCase().includes(query))
      : expanded;
    const sorted = [...filtered].sort((a, b) => a.title.localeCompare(b.title));
    const groups = {};
    sorted.forEach(t => {
      if (!groups[t._groupPhase]) groups[t._groupPhase] = [];
      groups[t._groupPhase].push(t);
    });
    const ordered = {};
    PHASE_ORDER.forEach(k => { if (groups[k]) ordered[k] = groups[k]; });
    Object.keys(groups).forEach(k => { if (!ordered[k]) ordered[k] = groups[k]; });
    return ordered;
  }, [masterTasks, resolvedMasterPhases, search]);
  const grouped = useMemo(() => groupByPhase(templates), [templates, search]);

  const totalCount = masterTasks.length + templates.length;

  // Returns inline styles for tinted phase badge (20% opacity bg + solid border)
  const phaseChipStyle = (phaseKey) => {
    const cfg = PHASE_COLORS[phaseKey] || PHASE_COLORS.general;
    return {
      backgroundColor: cfg.hex + "33",
      borderColor: cfg.hex,
      color: cfg.darkText,
    };
  };

  return (
    <>
      <div className="border border-border rounded-xl shadow-sm bg-card overflow-hidden">
        <button
          onClick={() => setOpen(v => !v)}
          className="w-full flex items-center justify-between px-5 py-3 bg-muted/50 hover:bg-muted transition-colors"
        >
          <div className="flex items-center gap-3">
            <Library className="w-4 h-4 text-muted-foreground" />
            <span className="font-semibold text-sm">Task Template Library</span>
            <span className="text-xs bg-accent/20 text-accent-foreground font-medium px-2 py-0.5 rounded-full">
              {totalCount} items
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Drag templates onto build rows · click Master Tasks to add with subtasks</span>
            {open ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </div>
        </button>

        {open && (
          <div className="p-4 space-y-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search library…"
                className="w-full pl-8 pr-3 py-1.5 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground"
              />
            </div>

            {/* ── Master Tasks (collapsible, folded by default) ── */}
            {masterTasks.length > 0 && (
              <div className="rounded-lg border border-border overflow-hidden">
                <button
                  onClick={() => setMasterSectionOpen(v => !v)}
                  className="w-full flex items-center justify-between px-3 py-2 bg-muted/40 hover:bg-muted/60 transition-colors text-left"
                >
                  <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Master Tasks
                    <span className="ml-1.5 text-muted-foreground font-normal normal-case tracking-normal">({masterTasks.length})</span>
                  </span>
                  {masterSectionOpen ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" /> : <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />}
                </button>
                {masterSectionOpen && (
                  <div className="p-3 space-y-4">
                    {Object.entries(groupedMasters).map(([phase, items]) => {
                      const cfg = PHASE_COLORS[phase] || PHASE_COLORS.general;
                      return (
                        <div key={phase}>
                          <p className="text-[10px] font-semibold uppercase tracking-wider mb-1.5" style={{ color: cfg.darkText }}>
                            {cfg.label}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {items.map(master => {
                              const subs = subtasksByParent[master.id] || [];
                              const chipPhase = master._groupPhase || master.phase || "general";
                              return (
                                <div
                                  key={`${master.id}-${master._groupPhase}`}
                                  className="flex items-center gap-2 pl-3 pr-1 py-1.5 rounded-lg border text-xs font-medium"
                                  style={phaseChipStyle(chipPhase)}
                                >
                                  <span className="truncate max-w-[140px]">{master.title}</span>
                                  {subs.length > 0 && (
                                    <span className="opacity-60 shrink-0">· {subs.length} sub</span>
                                  )}
                                  <button
                                    onClick={() => setAddDialog({ masterTask: master, subtasks: subs })}
                                    disabled={builds.length === 0}
                                    className="ml-1 flex items-center gap-0.5 px-2 py-0.5 rounded bg-primary/10 hover:bg-primary/20 text-primary font-semibold text-[10px] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                                    title={builds.length === 0 ? "No active builds" : "Add to schedule"}
                                  >
                                    <Plus className="w-3 h-3" />
                                    Add
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ── Sub-Tasks (collapsible, folded by default) ── */}
            {templates.length > 0 && (
              <div className="rounded-lg border border-border overflow-hidden">
                <button
                  onClick={() => setSubtaskSectionOpen(v => !v)}
                  className="w-full flex items-center justify-between px-3 py-2 bg-muted/40 hover:bg-muted/60 transition-colors text-left"
                >
                  <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Sub-Tasks
                    <span className="ml-1.5 text-muted-foreground font-normal normal-case tracking-normal">({templates.length})</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground hidden sm:block">Drag or click + to add</span>
                    {subtaskSectionOpen ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" /> : <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />}
                  </div>
                </button>
                {subtaskSectionOpen && (
                  <div className="p-3">
                    {Object.keys(grouped).length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-2">No sub-tasks match "{search}"</p>
                    ) : (
                      <div className="space-y-3">
                        {Object.entries(grouped).map(([phase, items]) => {
                          const cfg = PHASE_COLORS[phase] || PHASE_COLORS.general;
                          return (
                            <div key={phase}>
                              <p className="text-[10px] font-semibold uppercase tracking-wider mb-1.5" style={{ color: cfg.darkText }}>
                                {cfg.label}
                              </p>
                              <div className="flex flex-wrap gap-2">
                                {items.map(template => (
                                  <div
                                    key={template.id}
                                    draggable
                                    onDragStart={(e) => handleDragStart(e, template)}
                                    className="flex items-center gap-1.5 pl-2 pr-1 py-1.5 rounded-lg border text-xs font-medium cursor-grab active:cursor-grabbing select-none hover:shadow-md transition-shadow"
                                    style={phaseChipStyle(template.phase)}
                                  >
                                    <GripVertical className="w-3 h-3 opacity-40 shrink-0" />
                                    <span className="truncate max-w-[140px]">{template.title}</span>
                                    {template.checklist?.length > 0 && (
                                      <span className="opacity-50 shrink-0">· {template.checklist.length}</span>
                                    )}
                                    {/* Click-to-insert button */}
                                    <button
                                      onClick={(e) => { e.stopPropagation(); setSubtaskDialog({ template }); }}
                                      disabled={builds.length === 0}
                                      className="ml-0.5 flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-primary/10 hover:bg-primary/20 text-primary font-semibold text-[10px] transition-colors disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                                      title={builds.length === 0 ? "No active builds" : "Click to add to a build"}
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {totalCount === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">
                No templates yet — create some in the Templates page.
              </p>
            )}
          </div>
        )}
      </div>

      {addDialog && (
        <AddToScheduleDialog
          masterTask={addDialog.masterTask}
          subtasks={addDialog.subtasks}
          builds={builds}
          open
          onClose={() => setAddDialog(null)}
          onConfirm={({ buildId, startDate, endDate }) => onAddMasterTask?.(addDialog.masterTask, addDialog.subtasks, buildId, startDate, endDate)}
        />
      )}

      {subtaskDialog && (
        <AddSubtaskToScheduleDialog
          template={subtaskDialog.template}
          builds={builds}
          allBuildTasks={tasks}
          open
          onClose={() => setSubtaskDialog(null)}
          onConfirm={({ buildId, parentId, startDate, endDate }) =>
            onAddSubtask?.(subtaskDialog.template, buildId, parentId, startDate, endDate)
          }
        />
      )}
    </>
  );
}