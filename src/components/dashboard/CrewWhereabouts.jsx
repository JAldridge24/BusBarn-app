import { Card } from "@/components/ui/card";
import { Users } from "lucide-react";
import { parseISO, isValid, isWithinInterval, startOfDay, endOfDay } from "date-fns";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { getUserDisplayName, getUserInitials } from "@/lib/userHelpers";

const phaseColors = {
  electrical: "bg-amber-100 text-amber-700",
  carpentry:  "bg-orange-100 text-orange-700",
  plumbing:   "bg-blue-100 text-blue-700",
  exterior:   "bg-violet-100 text-violet-700",
  inspection: "bg-emerald-100 text-emerald-700",
  general:    "bg-slate-100 text-slate-600",
};

const today = new Date();

export default function CrewWhereabouts({ crew, tasks, builds }) {
  // Find task assigned to each crew member that is active today on the schedule
  // assigned_to may be a comma-separated list, so check inclusion
  const isAssigned = (t, name) =>
    t.assigned_to && t.assigned_to.split(",").map(s => s.trim()).includes(name);

  const activeStatuses = new Set(["todo", "in_progress"]);

  const assignments = crew.map(member => {
    const memberName = getUserDisplayName(member);

    // Prefer a task whose date range spans today
    const todayTask = tasks.find(t => {
      if (!isAssigned(t, memberName)) return false;
      if (!activeStatuses.has(t.status)) return false;
      if (!t.start_date || !t.end_date) return false;
      const start = parseISO(t.start_date);
      const end = parseISO(t.end_date);
      if (!isValid(start) || !isValid(end)) return false;
      return isWithinInterval(today, { start: startOfDay(start), end: endOfDay(end) });
    });

    // Fallback: any in_progress task assigned to this member
    const activeTask = todayTask || tasks.find(t =>
      isAssigned(t, memberName) && t.status === "in_progress"
    );

    const build = activeTask ? builds.find(b => b.id === activeTask.bus_build_id) : null;
    return { member, task: activeTask || null, build };
  });

  return (
    <Card className="p-5 border-0 shadow-sm">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
          <Users className="w-4 h-4 text-blue-500" />
        </div>
        <p className="font-semibold text-sm">Who is Where Today</p>
      </div>

      {assignments.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4 text-center">No crew members found</p>
      ) : (
        <ul className="space-y-2">
          {assignments.map(({ member, task, build }) => {
            const phaseClass = task ? (phaseColors[task.phase] || phaseColors.general) : null;
            return (
              <li key={member.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/40 transition-colors">
                {/* Avatar */}
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary shrink-0">
                  {getUserInitials(member)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{getUserDisplayName(member)}</p>
                  <p className="text-[11px] text-muted-foreground truncate capitalize">{member.role}</p>
                </div>
                <div className="text-right shrink-0 max-w-[160px]">
                  {task ? (
                    <Link to={`/builds/${build?.id}`} className="group">
                      <p className="text-xs font-medium truncate group-hover:text-accent transition-colors">{task.title}</p>
                      <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full font-medium", phaseClass)}>
                        {task.phase}
                      </span>
                    </Link>
                  ) : (
                    <span className="text-[11px] text-muted-foreground italic">No task today</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}