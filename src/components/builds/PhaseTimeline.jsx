import { cn } from "@/lib/utils";
import { Zap, Hammer, Droplets, Paintbrush, Search, Clipboard, Globe } from "lucide-react";
import { PHASE_COLORS, PHASE_ORDER } from "@/lib/phaseConfig";

const phaseIcons = {
  general:    Clipboard,
  exterior:   Globe,
  electrical: Zap,
  carpentry:  Hammer,
  plumbing:   Droplets,
  finishing:  Paintbrush,
  inspection: Search,
};

export default function PhaseTimeline({ currentPhase, activePhase, onPhaseClick, tasks }) {
  const phaseIndex = PHASE_ORDER.findIndex(k => k === currentPhase);

  return (
    <div className="flex items-center gap-0 overflow-x-auto pb-2">
      {PHASE_ORDER.map((key, idx) => {
        const config = PHASE_COLORS[key];
        const Icon = phaseIcons[key] || Clipboard;
        // Only count subtasks (exclude Master Task headers) for progress fractions
        const phaseTasks = tasks.filter(t => t.phase === key && t.task_tier === "subtask" && !t.is_template);
        const doneTasks = phaseTasks.filter(t => t.status === "done").length;
        const isActive = key === activePhase;

        return (
          <div key={key} className="flex items-center">
            <button
              onClick={() => onPhaseClick(key)}
              className={cn(
                "flex flex-col items-center gap-1.5 px-4 py-3 rounded-xl transition-all duration-200 min-w-[90px]",
                isActive ? "bg-card shadow-md ring-2 ring-accent" : "hover:bg-card/60",
              )}
            >
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center transition-all border-2"
                style={{
                  backgroundColor: config.hex + "33",
                  borderColor: config.hex,
                }}
              >
                <Icon
                  className="w-5 h-5"
                  style={{ color: config.darkText, strokeWidth: 2.5 }}
                />
              </div>
              <span className={cn(
                "text-xs font-medium whitespace-nowrap",
                isActive ? "text-foreground" : "text-muted-foreground"
              )}>
                {config.label}
              </span>
              {phaseTasks.length > 0 && (
                <span className="text-[10px] text-muted-foreground">
                  {doneTasks}/{phaseTasks.length}
                </span>
              )}
            </button>
            {idx < PHASE_ORDER.length - 1 && (
              <div className={cn(
                "w-8 h-0.5 shrink-0",
                idx < phaseIndex ? "bg-emerald-600" : "bg-border"
              )} />
            )}
          </div>
        );
      })}
    </div>
  );
}