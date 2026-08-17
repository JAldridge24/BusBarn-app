import { addDays, format, isWeekend, getDay } from "date-fns";
import { cn } from "@/lib/utils";

export default function GanttHeader({ viewStart, visibleDays, dayWidth, labelWidth, today, zoom = "day" }) {
  const days = Array.from({ length: visibleDays }, (_, i) => addDays(viewStart, i));

  // Build month groups for the top layer
  const monthGroups = [];
  let curMonth = null;
  days.forEach((d, i) => {
    const key = format(d, "MMMM yyyy");
    if (key !== curMonth) {
      monthGroups.push({ label: key, startIdx: i });
      curMonth = key;
    }
  });

  const getDayLabel = (d) => format(d, "d");

  const shouldShowDay = () => true;

  const todayStr = format(today, "yyyy-MM-dd");

  return (
    <div className="bg-muted/40 border-b-2 border-border sticky top-0 z-20">

      {/* ── Month Layer (top) ── */}
      <div className="flex border-b-2 border-border">
        {/* Sticky label column */}
        <div
          className="shrink-0 border-r border-border sticky left-0 z-20"
          style={{ width: labelWidth, minWidth: labelWidth, height: 24, background: "hsl(var(--primary))" }}
        />
        {monthGroups.map(({ label, startIdx }, idx) => {
          const nextStart = monthGroups[idx + 1]?.startIdx ?? visibleDays;
          const width = (nextStart - startIdx) * dayWidth;
          return (
            <div
              key={label + startIdx}
              className="flex items-center px-2 overflow-hidden border-r border-border/50"
              style={{ width, minWidth: width, height: 24, background: "hsl(var(--primary))" }}
            >
              {width > 30 && (
                <span className="text-[10px] font-bold text-primary-foreground uppercase tracking-widest truncate">
                  {label}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* ── Day Number Layer (bottom) ── */}
      <div className="flex">
        {/* Sticky label column */}
        <div
          className="shrink-0 bg-muted/40 border-r border-border sticky left-0 z-20"
          style={{ width: labelWidth, minWidth: labelWidth, height: 32 }}
        />
        {days.map((d, i) => {
          const isToday = format(d, "yyyy-MM-dd") === todayStr;
          const weekend = isWeekend(d);
          const isSat = getDay(d) === 6;
          const isSun = getDay(d) === 0;
          const show = shouldShowDay(d, i);

          return (
            <div
              key={i}
              className={cn(
                "text-center select-none overflow-hidden flex items-center justify-center",
                isToday
                  ? "text-accent font-bold"
                  : weekend
                    ? "text-foreground/80 font-bold"
                    : "text-muted-foreground font-medium",
              )}
              style={{
                width: dayWidth,
                minWidth: dayWidth,
                height: 32,
                fontSize: 10,
                backgroundColor: weekend ? "rgba(0,0,0,0.055)" : undefined,
                borderRight: isSun ? "1px solid rgba(0,0,0,0.18)" : "1px solid hsl(var(--border) / 0.3)",
                borderLeft: isSat ? "1px solid rgba(0,0,0,0.18)" : undefined,
              }}
            >
              {show && dayWidth >= 6 ? (
                (() => {
                  const label = getDayLabel(d);
                  if (label.length > 1) {
                    return (
                      <span className="flex flex-col items-center leading-none gap-px">
                        <span>{label[0]}</span>
                        <span>{label[1]}</span>
                      </span>
                    );
                  }
                  return label;
                })()
              ) : ""}
            </div>
          );
        })}
      </div>

    </div>
  );
}