import { useMemo, useState, useRef, useLayoutEffect } from "react";
import { addDays, differenceInDays, parseISO, isWeekend, getDay } from "date-fns";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronRight, GripVertical } from "lucide-react";
import GanttBar, { PHASE_COLORS_HEX } from "./GanttBar";
import DependencyArrows from "./DependencyArrows";

export default function GanttRow({
  build, tasks, viewStart, visibleDays, dayWidth, rowHeight,
  labelWidth, today, todayOffset, onBarMouseDown, onResizeMouseDown, onResizeLeftMouseDown,
  onDropTask, onCreateTask, onTaskClick, savedTaskId, parentCollapseState = {}, onParentCollapseChange,
  initiallyExpanded = false, onExpandChange, onReorderTasks,
  isReadOnly = false,
}) {
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const [parentExpandedState, setParentExpandedState] = useState(parentCollapseState);
  const rowRefs = useRef({});
  const [rowPositions, setRowPositions] = useState({});
  const containerRef = useRef(null);
  const days = Array.from({ length: visibleDays }, (_, i) => addDays(viewStart, i));

  // Vertical drag state for row reordering
  const [dragParentId, setDragParentId] = useState(null);
  const [dragSubInfo, setDragSubInfo] = useState(null); // { id, parentId }
  const [dragOverParentId, setDragOverParentId] = useState(null);
  const [dragOverSubId, setDragOverSubId] = useState(null);

  // Separate parents sorted by sort_order, then subtasks per parent
  const parents = useMemo(
    () => [...tasks.filter(t => t.task_tier === "parent")].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [tasks]
  );
  const subtasksMap = useMemo(() => {
    const map = {};
    const parentPhaseMap = {};
    parents.forEach(p => { map[p.id] = []; parentPhaseMap[p.id] = p.phase; });
    tasks.forEach(t => {
      if (t.task_tier === "subtask" && t.parent_task_id && map[t.parent_task_id] !== undefined) {
        const resolvedPhase = (t.phase && t.phase !== "general")
          ? t.phase
          : (parentPhaseMap[t.parent_task_id] || t.phase || "general");
        map[t.parent_task_id].push({ ...t, phase: resolvedPhase });
      }
    });
    // Sort subtasks within each parent by sort_order
    Object.keys(map).forEach(pid => {
      map[pid].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    });
    return map;
  }, [parents, tasks]);

  // Vertical DnD handlers — parent reorder
  const handleParentDragStart = (e, parentId) => {
    e.stopPropagation();
    setDragParentId(parentId);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", parentId);
  };

  const handleParentDragOver = (e, parentId) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverParentId(parentId);
  };

  const handleParentDrop = (e, targetParentId) => {
    e.preventDefault();
    if (!dragParentId || dragParentId === targetParentId) { resetDrag(); return; }
    const reordered = [...parents];
    const fromIdx = reordered.findIndex(p => p.id === dragParentId);
    const toIdx = reordered.findIndex(p => p.id === targetParentId);
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    // Persist all subtasks of each parent too (sort_order unchanged within parent)
    const allReordered = reordered.flatMap(p => [p, ...(subtasksMap[p.id] || [])]);
    onReorderTasks?.(reordered); // pass only parents for sort_order update
    resetDrag();
  };

  // Vertical DnD handlers — subtask reorder within parent
  const handleSubDragStart = (e, subId, parentId) => {
    e.stopPropagation();
    setDragSubInfo({ id: subId, parentId });
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", subId);
  };

  const handleSubDragOver = (e, subId) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverSubId(subId);
  };

  const handleSubDrop = (e, targetSubId, parentId) => {
    e.preventDefault();
    if (!dragSubInfo || dragSubInfo.id === targetSubId || dragSubInfo.parentId !== parentId) { resetDrag(); return; }
    const subs = [...(subtasksMap[parentId] || [])];
    const fromIdx = subs.findIndex(s => s.id === dragSubInfo.id);
    const toIdx = subs.findIndex(s => s.id === targetSubId);
    const [moved] = subs.splice(fromIdx, 1);
    subs.splice(toIdx, 0, moved);
    onReorderTasks?.(subs);
    resetDrag();
  };

  const resetDrag = () => {
    setDragParentId(null);
    setDragSubInfo(null);
    setDragOverParentId(null);
    setDragOverSubId(null);
  };

  // Legacy tasks (no tier, or subtasks with no parent)
  const legacyTasks = useMemo(
    () => tasks.filter(t => !t.task_tier || (t.task_tier === "subtask" && !t.parent_task_id)),
    [tasks]
  );

  // Summary bar: memoized min(start_date) / max(end_date) across all tasks in this build
  const summaryBar = useMemo(() => {
    const dated = tasks.filter(t => t.start_date);
    if (dated.length === 0) return null;
    let minStart = null;
    let maxEnd = null;
    dated.forEach(t => {
      const s = parseISO(t.start_date);
      const e = t.end_date ? parseISO(t.end_date) : addDays(s, 3);
      if (!minStart || s < minStart) minStart = s;
      if (!maxEnd || e > maxEnd) maxEnd = e;
    });
    const offsetDays = differenceInDays(minStart, viewStart);
    const widthDays = Math.max(differenceInDays(maxEnd, minStart), 1);
    return { offsetDays, widthDays };
  }, [tasks, viewStart]);

  const getBar = (task) => {
    if (!task.start_date) return null;
    const start = parseISO(task.start_date);
    const end = task.end_date ? parseISO(task.end_date) : addDays(start, 3);
    return {
      task,
      offsetDays: differenceInDays(start, viewStart),
      widthDays: Math.max(differenceInDays(end, start), 1),
    };
  };

  const getParentBar = (parent, subtasks) => {
    let start, end;
    if (parent.start_date) {
      start = parseISO(parent.start_date);
      end = parent.end_date ? parseISO(parent.end_date) : addDays(start, 5);
    } else {
      const scheduled = subtasks.filter(s => s.start_date);
      if (scheduled.length === 0) return null;
      start = scheduled.reduce((e, s) => { const d = parseISO(s.start_date); return d < e ? d : e; }, parseISO(scheduled[0].start_date));
      end = scheduled.reduce((l, s) => { const d = s.end_date ? parseISO(s.end_date) : addDays(parseISO(s.start_date), 3); return d > l ? d : l; }, parseISO(scheduled[0].end_date || scheduled[0].start_date));
    }
    return {
      task: parent,
      offsetDays: differenceInDays(start, viewStart),
      widthDays: Math.max(differenceInDays(end, start), 1),
      isParent: true,
    };
  };

  const PARENT_ROW_HEIGHT = 40;
  const SUBTASK_ROW_HEIGHT = rowHeight;

  useLayoutEffect(() => {
    if (!containerRef.current) return;
    const containerTop = containerRef.current.getBoundingClientRect().top;
    const positions = {};
    Object.entries(rowRefs.current).forEach(([id, el]) => {
      if (!el) return;
      const rect = el.getBoundingClientRect();
      positions[id] = { midY: rect.top - containerTop + rect.height / 2 };
    });
    setRowPositions(positions);
  }, [tasks, expanded, dayWidth, viewStart]);

  const TodayLine = ({ height }) =>
    todayOffset >= 0 && todayOffset < visibleDays ? (
      <div className="absolute top-0 bottom-0 w-px bg-accent/60 z-[2] pointer-events-none" style={{ left: todayOffset * dayWidth, height }} />
    ) : null;

  const DayGrid = ({ height }) =>
    days.map((d, i) => {
      const weekend = isWeekend(d);
      const isSat = getDay(d) === 6;
      return (
        <div
          key={i}
          className="absolute top-0 bottom-0 border-r border-border/10"
          style={{
            left: i * dayWidth,
            width: dayWidth,
            height,
            backgroundColor: weekend ? "rgba(0,0,0,0.055)" : undefined,
            borderLeft: weekend && isSat ? "1px solid rgba(0,0,0,0.12)" : undefined,
            borderRight: weekend && !isSat ? "1px solid rgba(0,0,0,0.12)" : undefined,
            zIndex: 0,
          }}
        />
      );
    });

  return (
    <div ref={containerRef} className="relative">
      {expanded && (
        <DependencyArrows
          tasks={tasks}
          viewStart={viewStart}
          dayWidth={dayWidth}
          labelWidth={labelWidth}
          rowPositions={rowPositions}
        />
      )}

      {/* Build label row */}
      <div className="flex items-center border-b border-border bg-muted/30" style={{ minHeight: 36 }}>
        <div
          className="shrink-0 flex items-center gap-2 px-3 border-r border-border bg-muted/50 cursor-pointer select-none sticky left-0 z-10"
          style={{ width: labelWidth, minWidth: labelWidth, minHeight: 36 }}
          onClick={() => { setExpanded(v => { const next = !v; onExpandChange?.(next); return next; }); }}
        >
          {expanded ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" /> : <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />}
          <div className="min-w-0">
            <p className="text-sm font-bold truncate">{build.name}</p>
            {build.client && <p className="text-[10px] text-muted-foreground truncate">{build.client}</p>}
          </div>
        </div>
        <div className="flex-1 relative" style={{ height: 36 }}>
          <DayGrid height={36} />
          <TodayLine height={36} />
          {!expanded && summaryBar && (
            <div
              className="absolute pointer-events-none"
              style={{
                left: summaryBar.offsetDays * dayWidth,
                top: "50%",
                transform: "translateY(-50%)",
                width: Math.max(summaryBar.widthDays * dayWidth, dayWidth),
                height: 14,
                borderRadius: 6,
                background: "linear-gradient(90deg, #334155 0%, #475569 40%, #64748b 100%)",
                border: "1px solid rgba(100,116,139,0.5)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)",
                opacity: 0.85,
              }}
            />
          )}
        </div>
      </div>

      {expanded && (
        <div className="transition-all duration-300 ease-in-out">
          {parents.map(parent => {
            const subs = subtasksMap[parent.id] || [];
            const parentBar = getParentBar(parent, subs);
            const parentExpanded = parentCollapseState[parent.id] !== undefined
              ? parentCollapseState[parent.id]
              : false;
            const parentHex = PHASE_COLORS_HEX[parent.phase] || "#334155";

            const handleParentToggle = () => {
              const newState = !parentExpanded;
              setParentExpandedState(prev => ({ ...prev, [parent.id]: newState }));
              onParentCollapseChange?.(parent.id, newState);
            };

            return (
              <div
                key={parent.id}
                draggable={!isReadOnly}
                onDragStart={!isReadOnly ? (e) => handleParentDragStart(e, parent.id) : undefined}
                onDragOver={!isReadOnly ? (e) => handleParentDragOver(e, parent.id) : undefined}
                onDrop={!isReadOnly ? (e) => handleParentDrop(e, parent.id) : undefined}
                onDragEnd={resetDrag}
                className={cn(dragOverParentId === parent.id && dragParentId !== parent.id && "border-t-2 border-t-primary/60")}
              >
                {/* Parent row */}
                <div
                  ref={el => { rowRefs.current[parent.id] = el; }}
                  className={cn(
                    "flex border-b border-border/50 bg-card",
                    dragParentId === parent.id && "opacity-40"
                  )}
                  style={{ minHeight: PARENT_ROW_HEIGHT }}
                >
                  <div
                    className="shrink-0 flex items-center px-2 border-r border-border/50 bg-card select-none sticky left-0 z-10"
                    style={{ width: labelWidth, minWidth: labelWidth }}
                  >
                    {!isReadOnly && (
                      <GripVertical className="w-3.5 h-3.5 text-muted-foreground/40 shrink-0 cursor-grab mr-1" />
                    )}
                    <button onClick={handleParentToggle} className="flex items-center gap-1 min-w-0 flex-1">
                      {parentExpanded
                        ? <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
                        : <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />}
                      <p className="text-xs font-semibold text-foreground truncate">{parent.title}</p>
                    </button>
                  </div>
                  <div className="relative flex-1" style={{ height: PARENT_ROW_HEIGHT }}>
                    <DayGrid height={PARENT_ROW_HEIGHT} />
                    <TodayLine height={PARENT_ROW_HEIGHT} />
                    {parentBar && (
                      <div
                        id={`gantt-bar-${parent.id}`}
                        className={cn(
                          "absolute flex items-center rounded border select-none hover:shadow-md transition-shadow z-[1]",
                          isReadOnly ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"
                        )}
                        style={{
                          left: parentBar.offsetDays * dayWidth,
                          top: Math.round((PARENT_ROW_HEIGHT - 22) / 2),
                          width: Math.max(parentBar.widthDays * dayWidth, dayWidth),
                          height: 22,
                          backgroundColor: parentHex,
                          borderColor: parentHex,
                        }}
                        onMouseDown={(e) => {
                          const startX = e.clientX;
                          let dragged = false;
                          const onMove = (me) => { if (Math.abs(me.clientX - startX) > 6) dragged = true; };
                          const onUp = (ue) => {
                            window.removeEventListener("mousemove", onMove);
                            if (!dragged && Math.abs(ue.clientX - startX) <= 6) onTaskClick?.(parent);
                          };
                          window.addEventListener("mousemove", onMove);
                          window.addEventListener("mouseup", onUp, { once: true });
                          if (!isReadOnly) onBarMouseDown(e, parent, () => dragged);
                        }}
                      >
                        {!isReadOnly && (
                          <div
                            className="w-2 h-full cursor-w-resize rounded-l hover:bg-black/20 shrink-0 absolute left-0 top-0"
                            onMouseDown={(e) => { e.stopPropagation(); onResizeLeftMouseDown?.(e, parent); }}
                          />
                        )}
                        <span className="text-[10px] font-bold text-white px-3 truncate flex-1 drop-shadow">{parent.title}</span>
                        {!isReadOnly && (
                          <div
                            className="w-2 h-full cursor-e-resize rounded-r hover:bg-black/20 shrink-0"
                            onMouseDown={(e) => { e.stopPropagation(); onResizeMouseDown?.(e, parent); }}
                          />
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Subtask rows */}
                {parentExpanded && subs.map((sub, subIdx) => {
                  const bar = getBar(sub);
                  const phaseHex = PHASE_COLORS_HEX[sub.phase] || PHASE_COLORS_HEX[parent.phase] || "#334155";
                  const isEven = subIdx % 2 === 1;
                  const rowBg = isEven ? phaseHex + "22" : phaseHex + "0d";
                  const hoverBg = phaseHex + "40";
                  return (
                    <div
                      key={sub.id}
                      ref={el => { rowRefs.current[sub.id] = el; }}
                      draggable={!isReadOnly}
                      onDragStart={!isReadOnly ? (e) => handleSubDragStart(e, sub.id, parent.id) : undefined}
                      onDragOver={!isReadOnly ? (e) => handleSubDragOver(e, sub.id) : undefined}
                      onDrop={!isReadOnly ? (e) => handleSubDrop(e, sub.id, parent.id) : undefined}
                      onDragEnd={resetDrag}
                      onMouseEnter={e => { e.currentTarget.style.backgroundColor = hoverBg; }}
                      onMouseLeave={e => { e.currentTarget.style.backgroundColor = rowBg; }}
                      className={cn(
                        "flex border-b border-border/30 animate-in fade-in duration-200",
                        dragSubInfo?.id === sub.id && "opacity-40",
                        dragOverSubId === sub.id && dragSubInfo?.id !== sub.id && "border-t-2 border-t-primary/60"
                      )}
                      style={{ minHeight: SUBTASK_ROW_HEIGHT, backgroundColor: rowBg }}
                    >
                      <div className="shrink-0 flex items-center px-2 pl-8 border-r border-border/30 bg-transparent sticky left-0 z-10" style={{ width: labelWidth, minWidth: labelWidth }}>
                        {!isReadOnly && (
                          <GripVertical className="w-3 h-3 text-muted-foreground/30 shrink-0 cursor-grab mr-1" />
                        )}
                        <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground/40 mr-2 shrink-0" />
                        <p className="text-xs text-muted-foreground truncate">{sub.title}</p>
                        {sub.assigned_to && (
                          <span className="ml-auto text-[10px] text-muted-foreground/70 truncate max-w-[60px]">{sub.assigned_to.split(" ")[0]}</span>
                        )}
                      </div>
                      <div
                        className="relative flex-1"
                        style={{ height: SUBTASK_ROW_HEIGHT }}
                        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const rect = e.currentTarget.getBoundingClientRect();
                          const offsetDays = Math.floor((e.clientX - rect.left) / dayWidth);
                          const startDate = addDays(viewStart, offsetDays);
                          const templateRaw = e.dataTransfer.getData("application/task-template");
                          if (templateRaw) {
                            onCreateTask?.({ ...JSON.parse(templateRaw), bus_build_id: build.id, start_date: startDate, end_date: addDays(startDate, 3), task_tier: "subtask" });
                            return;
                          }
                          const bankRaw = e.dataTransfer.getData("application/task-bank");
                          if (bankRaw) {
                            const { taskId } = JSON.parse(bankRaw);
                            onDropTask?.(taskId, build.id, startDate, addDays(startDate, 3));
                          }
                        }}
                      >
                        <DayGrid height={SUBTASK_ROW_HEIGHT} />
                        <TodayLine height={SUBTASK_ROW_HEIGHT} />
                        {bar && (
                          <GanttBar
                            task={sub}
                            offsetDays={bar.offsetDays}
                            widthDays={bar.widthDays}
                            dayWidth={dayWidth}
                            rowHeight={SUBTASK_ROW_HEIGHT}
                            onBarMouseDown={onBarMouseDown}
                            onResizeMouseDown={onResizeMouseDown}
                            onResizeLeftMouseDown={onResizeLeftMouseDown}
                            onTaskClick={onTaskClick}
                            saved={savedTaskId === sub.id}
                            isReadOnly={isReadOnly}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}

          {/* Legacy / flat tasks (no parent) */}
          {legacyTasks.filter(t => t.start_date).map(task => {
            const bar = getBar(task);
            return (
              <div key={task.id} ref={el => { rowRefs.current[task.id] = el; }} className="flex border-b border-border/30" style={{ minHeight: SUBTASK_ROW_HEIGHT }}>
                <div className="shrink-0 flex items-center px-4 border-r border-border/30 bg-card sticky left-0 z-10" style={{ width: labelWidth, minWidth: labelWidth }}>
                  <p className="text-xs text-muted-foreground truncate">{task.title}</p>
                </div>
                <div className="relative flex-1" style={{ height: SUBTASK_ROW_HEIGHT }}>
                  <DayGrid height={SUBTASK_ROW_HEIGHT} />
                  <TodayLine height={SUBTASK_ROW_HEIGHT} />
                  {bar && (
                    <GanttBar
                      task={task}
                      offsetDays={bar.offsetDays}
                      widthDays={bar.widthDays}
                      dayWidth={dayWidth}
                      rowHeight={SUBTASK_ROW_HEIGHT}
                      onBarMouseDown={onBarMouseDown}
                      onResizeMouseDown={onResizeMouseDown}
                      onResizeLeftMouseDown={onResizeLeftMouseDown}
                      onTaskClick={onTaskClick}
                      saved={savedTaskId === task.id}
                      isReadOnly={isReadOnly}
                    />
                  )}
                </div>
              </div>
            );
          })}

          {/* Empty placeholder — droppable */}
          {parents.length === 0 && legacyTasks.length === 0 && (
            <div className="flex border-b border-border/30" style={{ minHeight: rowHeight }}>
              <div className="shrink-0 flex items-center px-4 border-r border-border/30 text-xs text-muted-foreground bg-card sticky left-0 z-10" style={{ width: labelWidth, minWidth: labelWidth }}>
                Drop a template here
              </div>
              <div
                className="flex-1 relative"
                style={{ height: rowHeight }}
                onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; }}
                onDrop={(e) => {
                  e.preventDefault();
                  const rect = e.currentTarget.getBoundingClientRect();
                  const offsetDays = Math.floor((e.clientX - rect.left) / dayWidth);
                  const startDate = addDays(viewStart, offsetDays);
                  const templateRaw = e.dataTransfer.getData("application/task-template");
                  if (templateRaw) {
                    onCreateTask?.({ ...JSON.parse(templateRaw), bus_build_id: build.id, start_date: startDate, end_date: addDays(startDate, 3), task_tier: "subtask" });
                  }
                }}
              >
                <DayGrid height={rowHeight} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}