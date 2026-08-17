import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import { addDays, format, differenceInDays, parseISO, startOfDay, isWeekend, getDay } from "date-fns";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import GanttRow from "./GanttRow";
import GanttHeader from "./GanttHeader";
import GanttLegend from "./GanttLegend";
import TaskBank from "./TaskBank";

// Renders one full-height shaded stripe per weekend day, plus darker borders on Fri/Sun edges.
// Single absolute-positioned layer → zero per-row cost, smooth scrolling.
function WeekendOverlay({ viewStart, visibleDays, dayWidth, labelWidth }) {
  const stripes = useMemo(() => {
    const result = [];
    for (let i = 0; i < visibleDays; i++) {
      const d = addDays(viewStart, i);
      if (isWeekend(d)) {
        const isSat = getDay(d) === 6;
        result.push({ i, isSat });
      }
    }
    return result;
  }, [viewStart, visibleDays, dayWidth]);

  return (
    <div
      className="absolute inset-0 pointer-events-none z-0"
      style={{ left: labelWidth }}
    >
      {stripes.map(({ i, isSat }) => (
        <div
          key={i}
          className="absolute top-0 bottom-0"
          style={{
            left: i * dayWidth,
            width: dayWidth,
            backgroundColor: "rgba(0,0,0,0.055)",
            borderLeft: isSat ? "1px solid rgba(0,0,0,0.12)" : undefined,
            borderRight: !isSat ? "1px solid rgba(0,0,0,0.12)" : undefined,
          }}
        />
      ))}
    </div>
  );
}



const LABEL_WIDTH = 250;
const ROW_HEIGHT = 48;
const PARENT_ROW_HEIGHT = 40;
const BUILD_HEADER_HEIGHT = 36;

const ZOOM_CONFIGS = {
  day:   { dayWidth: 36, label: "Day" },
  week:  { dayWidth: 14, label: "Week" },
  month: { dayWidth:  6, label: "Month" },
};

// How many days fit in the available timeline width at the current dayWidth
function calcVisibleDays(containerWidth, dayWidth, fallback) {
  if (!containerWidth || containerWidth <= 0) return fallback;
  const timelineWidth = containerWidth - LABEL_WIDTH;
  return Math.max(fallback, Math.floor(timelineWidth / dayWidth));
}



export default function GanttChart({ builds, tasks, onUpdateTask, onCreateTask, onTaskClick, onAddMasterTask, onAddSubtask, onReorderTasks, onResizePreview, isReadOnly = false }) {
  const today = startOfDay(new Date());
  const [viewStart, setViewStart] = useState(() => addDays(today, -7));
  const [zoom, setZoom] = useState("day");
  const [savedTaskId, setSavedTaskId] = useState(null);
  const [containerWidth, setContainerWidth] = useState(0);
  // Build-level fold state — always starts collapsed, no persistence
  const [buildExpandedState, setBuildExpandedState] = useState({});
  const [parentCollapseState, setParentCollapseState] = useState({});
  const dragState = useRef(null);
  const containerRef = useRef(null);

  // Track container width for ultrawide scaling
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(entries => {
      setContainerWidth(entries[0]?.contentRect.width ?? 0);
    });
    ro.observe(el);
    setContainerWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const flashSaved = (taskId) => {
    setSavedTaskId(taskId);
    setTimeout(() => setSavedTaskId(null), 1200);
  };

  const { dayWidth } = ZOOM_CONFIGS[zoom];
  const baseFallback = zoom === "day" ? 120 : zoom === "week" ? 180 : 365;
  const visibleDays = calcVisibleDays(containerWidth, dayWidth, baseFallback);
  const viewEnd = addDays(viewStart, visibleDays);
  const pan = (days) => setViewStart(d => addDays(d, days));

  const tasksByBuild = useMemo(() => {
    const map = {};
    builds.forEach(b => { map[b.id] = []; });
    tasks.forEach(t => { if (map[t.bus_build_id]) map[t.bus_build_id].push(t); });
    return map;
  }, [builds, tasks]);

  const handleBarMouseDown = useCallback((e, task, getIsDragged) => {
    e.preventDefault();
    const startX = e.clientX;
    const origStart = task.start_date ? parseISO(task.start_date) : today;
    const origEnd = task.end_date ? parseISO(task.end_date) : addDays(origStart, 3);
    const durationDays = differenceInDays(origEnd, origStart);

    // Capture subtask snapshots for sticky movement when dragging a parent
    const isParent = task.task_tier === "parent";
    const subtaskSnapshots = isParent
      ? tasks
          .filter(t => t.task_tier === "subtask" && t.parent_task_id === task.id && t.start_date)
          .map(t => {
            const sStart = parseISO(t.start_date);
            const sEnd = t.end_date ? parseISO(t.end_date) : addDays(sStart, 1);
            return { id: t.id, origStart: sStart, duration: differenceInDays(sEnd, sStart) };
          })
      : [];

    dragState.current = { taskId: task.id, startX, origStart, durationDays, subtaskSnapshots, pendingDeltaDays: 0 };

    const onMouseMove = (me) => {
      if (!dragState.current) return;
      const deltaDays = Math.round((me.clientX - dragState.current.startX) / dayWidth);
      dragState.current.pendingDeltaDays = deltaDays;
      const newStart = addDays(dragState.current.origStart, deltaDays);
      dragState.current.pendingStart = newStart;
      dragState.current.pendingEnd = addDays(newStart, dragState.current.durationDays);

      const bar = document.getElementById(`gantt-bar-${task.id}`);
      if (bar) bar.style.left = `${differenceInDays(newStart, viewStart) * dayWidth}px`;

      // Move subtask bars visually in sync
      dragState.current.subtaskSnapshots.forEach(snap => {
        const subBar = document.getElementById(`gantt-bar-${snap.id}`);
        if (subBar) {
          const newSubStart = addDays(snap.origStart, deltaDays);
          subBar.style.left = `${differenceInDays(newSubStart, viewStart) * dayWidth}px`;
        }
      });

      onResizePreview?.(task.id, format(newStart, "yyyy-MM-dd"), format(dragState.current.pendingEnd, "yyyy-MM-dd"));
    };

    const onMouseUp = () => {
      if (dragState.current?.pendingStart && getIsDragged?.()) {
        const delta = dragState.current.pendingDeltaDays;
        // Save parent
        onUpdateTask(dragState.current.taskId, {
          start_date: format(dragState.current.pendingStart, "yyyy-MM-dd"),
          end_date: format(dragState.current.pendingEnd, "yyyy-MM-dd"),
        });
        // Save all subtasks shifted by same delta
        dragState.current.subtaskSnapshots.forEach(snap => {
          const newSubStart = addDays(snap.origStart, delta);
          const newSubEnd = addDays(newSubStart, snap.duration);
          onUpdateTask(snap.id, {
            start_date: format(newSubStart, "yyyy-MM-dd"),
            end_date: format(newSubEnd, "yyyy-MM-dd"),
          });
        });
        flashSaved(task.id);
      }
      dragState.current = null;
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }, [today, viewStart, dayWidth, onUpdateTask, onResizePreview, tasks]);

  const handleResizeMouseDown = useCallback((e, task) => {
    // Right-edge resize: extends the parent's end date.
    // Subtasks stay in their relative positions; those that would fall outside are clamped.
    e.preventDefault(); e.stopPropagation();
    const startX = e.clientX;
    const origEnd = task.end_date ? parseISO(task.end_date) : addDays(today, 3);
    const origStart = task.start_date ? parseISO(task.start_date) : today;

    const isParent = task.task_tier === "parent";
    const subtaskSnapshots = isParent
      ? tasks
          .filter(t => t.task_tier === "subtask" && t.parent_task_id === task.id && t.start_date)
          .map(t => {
            const sStart = parseISO(t.start_date);
            const sEnd = t.end_date ? parseISO(t.end_date) : addDays(sStart, 1);
            return {
              id: t.id,
              origStart: sStart,
              duration: differenceInDays(sEnd, sStart),
              offsetFromParentEnd: differenceInDays(sStart, origEnd), // relative to old end
            };
          })
      : [];

    dragState.current = { taskId: task.id, startX, origEnd, origStart, subtaskSnapshots };

    const onMouseMove = (me) => {
      if (!dragState.current) return;
      const deltaDays = Math.round((me.clientX - dragState.current.startX) / dayWidth);
      const newEnd = addDays(dragState.current.origEnd, deltaDays);
      if (differenceInDays(newEnd, dragState.current.origStart) < 1) return;
      const bar = document.getElementById(`gantt-bar-${task.id}`);
      if (bar) bar.style.width = `${Math.max(differenceInDays(newEnd, dragState.current.origStart), 1) * dayWidth}px`;
      dragState.current.pendingEnd = newEnd;
      // Subtask bars: keep their current position; clamp visually if they'd overflow
      dragState.current.subtaskSnapshots.forEach(snap => {
        const subBar = document.getElementById(`gantt-bar-${snap.id}`);
        if (subBar) {
          // Clamp: if subtask end would exceed new parent end, slide it to fit
          const subEnd = addDays(snap.origStart, snap.duration);
          if (subEnd > newEnd) {
            const clampedEnd = newEnd;
            const clampedStart = addDays(clampedEnd, -snap.duration);
            subBar.style.left = `${differenceInDays(clampedStart, viewStart) * dayWidth}px`;
          }
          // else no visual change needed
        }
      });
      onResizePreview?.(task.id, format(dragState.current.origStart, "yyyy-MM-dd"), format(newEnd, "yyyy-MM-dd"));
    };

    const onMouseUp = () => {
      if (dragState.current?.pendingEnd) {
        const newEnd = dragState.current.pendingEnd;
        onUpdateTask(dragState.current.taskId, {
          start_date: format(dragState.current.origStart, "yyyy-MM-dd"),
          end_date: format(newEnd, "yyyy-MM-dd"),
        });
        // Persist subtasks: clamp those that fall outside new parent end
        dragState.current.subtaskSnapshots.forEach(snap => {
          const subEnd = addDays(snap.origStart, snap.duration);
          if (subEnd > newEnd) {
            const clampedEnd = newEnd;
            const clampedStart = addDays(clampedEnd, -snap.duration);
            onUpdateTask(snap.id, {
              start_date: format(clampedStart, "yyyy-MM-dd"),
              end_date: format(clampedEnd, "yyyy-MM-dd"),
            });
          }
        });
        flashSaved(task.id);
      }
      dragState.current = null;
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }, [today, viewStart, dayWidth, onUpdateTask, onResizePreview, tasks]);

  const handleResizeLeftMouseDown = useCallback((e, task) => {
    // Left-edge resize: shifts the parent's start date AND all subtasks by the same delta (sticky offsets)
    e.preventDefault(); e.stopPropagation();
    const startX = e.clientX;
    const origStart = task.start_date ? parseISO(task.start_date) : today;
    const origEnd = task.end_date ? parseISO(task.end_date) : addDays(origStart, 3);

    // Snapshot subtask offsets relative to parent start (only for parent tasks)
    const isParent = task.task_tier === "parent";
    const subtaskSnapshots = isParent
      ? tasks
          .filter(t => t.task_tier === "subtask" && t.parent_task_id === task.id && t.start_date)
          .map(t => {
            const sStart = parseISO(t.start_date);
            const sEnd = t.end_date ? parseISO(t.end_date) : addDays(sStart, 1);
            return {
              id: t.id,
              offsetFromParent: differenceInDays(sStart, origStart),
              duration: differenceInDays(sEnd, sStart),
            };
          })
      : [];

    dragState.current = { taskId: task.id, startX, origStart, origEnd, subtaskSnapshots };

    const onMouseMove = (me) => {
      if (!dragState.current) return;
      const deltaDays = Math.round((me.clientX - dragState.current.startX) / dayWidth);
      const newStart = addDays(dragState.current.origStart, deltaDays);
      if (differenceInDays(dragState.current.origEnd, newStart) < 1) return;
      const bar = document.getElementById(`gantt-bar-${task.id}`);
      if (bar) {
        bar.style.left = `${differenceInDays(newStart, viewStart) * dayWidth}px`;
        bar.style.width = `${Math.max(differenceInDays(dragState.current.origEnd, newStart), 1) * dayWidth}px`;
      }
      // Move subtask bars visually, preserving their relative offset from parent start
      dragState.current.subtaskSnapshots.forEach(snap => {
        const subBar = document.getElementById(`gantt-bar-${snap.id}`);
        if (subBar) {
          const newSubStart = addDays(newStart, snap.offsetFromParent);
          subBar.style.left = `${differenceInDays(newSubStart, viewStart) * dayWidth}px`;
        }
      });
      dragState.current.pendingStart = newStart;
      dragState.current.pendingDelta = deltaDays;
      onResizePreview?.(task.id, format(newStart, "yyyy-MM-dd"), format(dragState.current.origEnd, "yyyy-MM-dd"));
    };

    const onMouseUp = () => {
      if (dragState.current?.pendingStart) {
        const newStart = dragState.current.pendingStart;
        // Save parent
        onUpdateTask(dragState.current.taskId, {
          start_date: format(newStart, "yyyy-MM-dd"),
          end_date: format(dragState.current.origEnd, "yyyy-MM-dd"),
        });
        // Save subtasks preserving their sticky relative offsets
        dragState.current.subtaskSnapshots.forEach(snap => {
          const newSubStart = addDays(newStart, snap.offsetFromParent);
          const newSubEnd = addDays(newSubStart, snap.duration);
          onUpdateTask(snap.id, {
            start_date: format(newSubStart, "yyyy-MM-dd"),
            end_date: format(newSubEnd, "yyyy-MM-dd"),
          });
        });
        flashSaved(task.id);
      }
      dragState.current = null;
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }, [today, viewStart, dayWidth, onUpdateTask, onResizePreview, tasks]);



  const todayOffset = differenceInDays(today, viewStart);

  const handleDropTask = useCallback((taskId, buildId, startDate, endDate) => {
    onUpdateTask(taskId, {
      bus_build_id: buildId,
      start_date: format(startDate, "yyyy-MM-dd"),
      end_date: format(endDate, "yyyy-MM-dd"),
    });
  }, [onUpdateTask]);

  const toggleAllParents = (shouldExpand) => {
    const allParents = tasks.filter(t => t.task_tier === "parent" && !t.is_template);
    const newState = {};
    allParents.forEach(p => { newState[p.id] = shouldExpand; });
    setParentCollapseState(newState);
  };

  const handleParentCollapseChange = (parentId, isExpanded) => {
    setParentCollapseState(prev => ({ ...prev, [parentId]: isExpanded }));
  };

  const handleBuildExpandChange = (buildId, isExpanded) => {
    setBuildExpandedState(prev => ({ ...prev, [buildId]: isExpanded }));
  };

  const toggleAllBuilds = (shouldExpand) => {
    const next = {};
    builds.forEach(b => { next[b.id] = shouldExpand; });
    setBuildExpandedState(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <GanttLegend />
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex rounded-md border border-border overflow-hidden">
            {Object.entries(ZOOM_CONFIGS).map(([key, cfg]) => (
              <button
                key={key}
                onClick={() => setZoom(key)}
                className={`px-3 py-1 text-xs font-medium transition-colors ${zoom === key ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"}`}
              >
                {cfg.label}
              </button>
            ))}
          </div>
          <div className="flex gap-1 rounded-md border border-border overflow-hidden bg-background">
            <button
              onClick={() => { toggleAllBuilds(true); toggleAllParents(true); }}
              className="px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              title="Expand all builds and tasks"
            >
              Unfold All
            </button>
            <div className="border-l border-border" />
            <button
              onClick={() => { toggleAllBuilds(false); toggleAllParents(false); }}
              className="px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              title="Collapse all builds and tasks"
            >
              Fold All
            </button>
          </div>
          <Button variant="outline" size="sm" onClick={() => setViewStart(addDays(today, -7))}>Today</Button>
          <Button variant="outline" size="icon" className="w-8 h-8" onClick={() => pan(-Math.round(visibleDays / 4))}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-sm text-muted-foreground min-w-[160px] text-center">
            {format(viewStart, "MMM d")} – {format(viewEnd, "MMM d, yyyy")}
          </span>
          <Button variant="outline" size="icon" className="w-8 h-8" onClick={() => pan(Math.round(visibleDays / 4))}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <Card className="border-0 shadow-sm w-full">
        <div className="overflow-x-auto w-full" ref={containerRef}>
          <div style={{ width: Math.max(containerWidth, LABEL_WIDTH + visibleDays * dayWidth), position: "relative" }}>
            {/* Full-height weekend overlay — rendered once, sits behind all rows */}
            <WeekendOverlay viewStart={viewStart} visibleDays={visibleDays} dayWidth={dayWidth} labelWidth={LABEL_WIDTH} />
            <GanttHeader viewStart={viewStart} visibleDays={visibleDays} dayWidth={dayWidth} labelWidth={LABEL_WIDTH} today={today} zoom={zoom} />
            <div className="divide-y divide-border">
              {builds.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground text-sm">No bus builds found</div>
              ) : (
                builds.map((build) => (
                  <GanttRow
                  key={build.id}
                  build={build}
                  tasks={tasksByBuild[build.id] || []}
                  viewStart={viewStart}
                  visibleDays={visibleDays}
                  dayWidth={dayWidth}
                  rowHeight={ROW_HEIGHT}
                  labelWidth={LABEL_WIDTH}
                  today={today}
                  todayOffset={todayOffset}
                  onBarMouseDown={isReadOnly ? () => {} : handleBarMouseDown}
                  onResizeMouseDown={isReadOnly ? () => {} : handleResizeMouseDown}
                  onResizeLeftMouseDown={isReadOnly ? () => {} : handleResizeLeftMouseDown}
                  onUpdateTask={isReadOnly ? () => {} : onUpdateTask}
                  onDropTask={isReadOnly ? () => {} : handleDropTask}
                  onCreateTask={isReadOnly ? () => {} : onCreateTask}
                  onTaskClick={onTaskClick}
                  savedTaskId={savedTaskId}
                  parentCollapseState={parentCollapseState}
                  onParentCollapseChange={handleParentCollapseChange}
                  initiallyExpanded={buildExpandedState[build.id] === true}
                  onExpandChange={(isExp) => handleBuildExpandChange(build.id, isExp)}
                  onReorderTasks={onReorderTasks}
                  isReadOnly={isReadOnly}
                  />
                ))
              )}
            </div>


          </div>
        </div>
      </Card>

      {!isReadOnly && (
        <TaskBank
          builds={builds}
          tasks={tasks}
          onAddMasterTask={onAddMasterTask}
          onAddSubtask={onAddSubtask}
        />
      )}
    </div>
  );
}