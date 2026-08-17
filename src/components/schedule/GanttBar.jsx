import { useState, useRef } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import { PHASE_COLORS } from "@/lib/phaseConfig";

// Derive solid hex from PHASE_COLORS dynamically so new phases (exterior, etc.) are always included
export const PHASE_COLORS_HEX = Object.fromEntries(
  Object.entries(PHASE_COLORS).map(([key, val]) => [key, val.hex])
);

// Done status color - forest green
const DONE_COLOR = "#064e3b";

const HANDLE_WIDTH = 8;
const DRAG_THRESHOLD = 6;

function getSubtaskBarStyle(task) {
  const status = task.status;
  if (status === "redo_required") {
    return { backgroundColor: "#fee2e2", borderColor: "#ef4444", color: "#b91c1c" };
  }
  if (status === "todo") {
    return { backgroundColor: "#e2e8f0", borderColor: "#cbd5e1", color: "#64748b" };
  }
  if (status === "done") {
    return { backgroundColor: "#dbeafe", borderColor: DONE_COLOR, color: DONE_COLOR };
  }
  // in_progress, review → tinted phase color (20% bg + solid border + dark text)
  const phaseColor = PHASE_COLORS[task.phase];
  const solid = phaseColor?.hex || "#64748b";
  const darkText = phaseColor?.darkText || "#1e293b";
  return { backgroundColor: solid + "33", borderColor: solid, color: darkText };
}

export default function GanttBar({
  task, offsetDays, widthDays, dayWidth, rowHeight,
  onBarMouseDown, onResizeMouseDown, onResizeLeftMouseDown, onTaskClick,
  saved,
  isReadOnly = false,
}) {
  const [hovered, setHovered] = useState(false);

  const isSubtask = task.task_tier === "subtask";
  const isRedoRequired = task.status === "redo_required";
  const isDone = task.status === "done";

  const phaseColor = PHASE_COLORS_HEX[task.phase] || "#334155";

  // Parent bars: always solid phase color
  // Subtask bars: status-driven color
  const barStyle = isSubtask
    ? getSubtaskBarStyle(task)
    : { backgroundColor: phaseColor, borderColor: phaseColor, color: "#ffffff" };

  const textColor = isSubtask ? (barStyle.color || "#1e293b") : "#ffffff";
  const left = offsetDays * dayWidth;
  const width = Math.max(widthDays * dayWidth, dayWidth);
  const top = Math.round((rowHeight - 28) / 2);

  const initials = task.assigned_to
    ? task.assigned_to.split(" ").map(n => n[0]).join("").slice(0, 2)
    : null;

  const mouseDownX = useRef(0);
  const isDragged = useRef(false);

  const handleMouseDown = (e) => {
    if (isReadOnly) return;
    mouseDownX.current = e.clientX;
    isDragged.current = false;
    const onMove = (me) => {
      if (Math.abs(me.clientX - mouseDownX.current) > DRAG_THRESHOLD) isDragged.current = true;
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", () => window.removeEventListener("mousemove", onMove), { once: true });
    onBarMouseDown(e, task, () => isDragged.current);
  };

  const handleClick = (e) => {
    if (isDragged.current || Math.abs(e.clientX - mouseDownX.current) > DRAG_THRESHOLD) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    onTaskClick?.(task);
  };

  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            id={`gantt-bar-${task.id}`}
            className={cn(
              "absolute flex items-center rounded border select-none transition-shadow z-[1]",
              !isReadOnly && "cursor-grab active:cursor-grabbing",
              isReadOnly && "cursor-pointer",
              hovered && "shadow-lg",
              saved && "ring-2 ring-emerald-400 ring-offset-1",
              isRedoRequired && "animate-pulse"
            )}
            style={{
              left,
              top,
              width,
              height: 28,
              ...barStyle,
            }}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            onClick={handleClick}
            onMouseDown={handleMouseDown}
          >
            {!isReadOnly && (
              <div
                className="absolute left-0 top-0 h-full rounded-l cursor-w-resize hover:bg-black/20 z-10"
                style={{ width: HANDLE_WIDTH }}
                onMouseDown={(e) => { e.stopPropagation(); onResizeLeftMouseDown?.(e, task); }}
              />
            )}

            <span
              className={cn(
                "text-[10px] font-semibold truncate flex-1 drop-shadow",
                isSubtask && isDone && "line-through opacity-70"
              )}
              style={{ paddingLeft: HANDLE_WIDTH + 4, paddingRight: HANDLE_WIDTH + 4, color: textColor }}
            >
              {isDone && isSubtask ? "✓ " : ""}{task.title}
            </span>

            {initials && (
              <div
                className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 mr-1"
                style={{ backgroundColor: "rgba(0,0,0,0.15)", color: textColor }}
              >
                {initials}
              </div>
            )}

            {saved && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                <span className="bg-emerald-500/90 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-sm shadow">
                  Saved ✓
                </span>
              </div>
            )}

            {!isReadOnly && (
              <div
                className="absolute right-0 top-0 h-full rounded-r cursor-e-resize hover:bg-black/20 z-10"
                style={{ width: HANDLE_WIDTH }}
                onMouseDown={(e) => { e.stopPropagation(); onResizeMouseDown(e, task); }}
              />
            )}
          </div>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs space-y-1 max-w-[200px]">
          <p className="font-semibold">{task.title}</p>
          {task.depends_on_id && <p className="text-amber-500 font-semibold text-[10px]">↳ Has prerequisite</p>}
          {task.assigned_to && <p className="text-muted-foreground">👤 {task.assigned_to}</p>}
          {task.start_date && (
            <p className="text-muted-foreground">
              {format(parseISO(task.start_date), "MMM d")}
              {task.end_date && ` → ${format(parseISO(task.end_date), "MMM d")}`}
            </p>
          )}
          <p className="capitalize text-muted-foreground">{task.phase} · {task.status}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}