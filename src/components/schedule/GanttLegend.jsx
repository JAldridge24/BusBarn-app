import { PHASE_COLORS, PHASE_ORDER } from "@/lib/phaseConfig";

export default function GanttLegend() {
  return (
    <div className="flex items-center gap-4 flex-wrap">
      {PHASE_ORDER.map(key => {
        const phase = PHASE_COLORS[key];
        return (
          <div key={key} className="flex items-center gap-1.5">
            <div
              className="w-3 h-3 rounded-sm"
              style={{ backgroundColor: phase.hex }}
            />
            <span className="text-xs text-muted-foreground">{phase.label}</span>
          </div>
        );
      })}
    </div>
  );
}