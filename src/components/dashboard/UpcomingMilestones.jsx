import { Card } from "@/components/ui/card";
import { Flag, ChevronRight } from "lucide-react";
import { parseISO, isValid, differenceInDays, format } from "date-fns";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

const today = new Date();
today.setHours(0, 0, 0, 0);

export default function UpcomingMilestones({ tasks, builds }) {
  // Only subtasks (not Master Task headers) with an end_date, not done, sorted soonest first
  const milestones = tasks
    .filter(t => t.task_tier === "subtask" && !t.is_template && t.end_date && t.status !== "done")
    .map(t => {
      const end = parseISO(t.end_date);
      const daysLeft = isValid(end) ? differenceInDays(end, today) : null;
      const build = builds.find(b => b.id === t.bus_build_id);
      return { ...t, daysLeft, buildName: build?.name || "Unknown Build", buildId: t.bus_build_id };
    })
    .filter(t => t.daysLeft !== null)
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 5);

  return (
    <Card className="p-5 border-0 shadow-sm">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-8 h-8 rounded-lg bg-violet-500/10 flex items-center justify-center">
          <Flag className="w-4 h-4 text-violet-500" />
        </div>
        <p className="font-semibold text-sm">Upcoming Milestones</p>
      </div>

      {milestones.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4 text-center">No upcoming milestones</p>
      ) : (
        <ul className="space-y-2">
          {milestones.map(m => {
            const overdue = m.daysLeft < 0;
            const soon = m.daysLeft >= 0 && m.daysLeft <= 3;
            return (
              <li key={m.id}>
                <Link to={`/builds/${m.buildId}`} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/60 transition-colors group">
                  <div className={cn(
                    "w-1.5 h-10 rounded-full shrink-0",
                    overdue ? "bg-red-500" : soon ? "bg-amber-400" : "bg-emerald-400"
                  )} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{m.title}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{m.buildName}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={cn(
                      "text-xs font-semibold",
                      overdue ? "text-red-600" : soon ? "text-amber-600" : "text-emerald-600"
                    )}>
                      {overdue ? `${Math.abs(m.daysLeft)}d overdue` : m.daysLeft === 0 ? "Today" : `${m.daysLeft}d`}
                    </p>
                    <p className="text-[10px] text-muted-foreground">{format(parseISO(m.end_date), "MMM d")}</p>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground transition-colors shrink-0" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}