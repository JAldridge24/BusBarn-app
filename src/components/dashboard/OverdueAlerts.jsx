import { Card } from "@/components/ui/card";
import { AlertTriangle, ChevronRight } from "lucide-react";
import { parseISO, isValid, differenceInDays, format } from "date-fns";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

const today = new Date();
today.setHours(0, 0, 0, 0);

export default function OverdueAlerts({ tasks, builds }) {
  const overdue = tasks
    .filter(t => {
      if (t.task_tier !== "subtask" || t.is_template) return false;
      if (t.status === "done") return false;
      const end = t.end_date ? parseISO(t.end_date) : null;
      if (!end || !isValid(end)) return false;
      return differenceInDays(end, today) < 0;
    })
    .map(t => {
      const end = parseISO(t.end_date);
      const daysLate = Math.abs(differenceInDays(end, today));
      const build = builds.find(b => b.id === t.bus_build_id);
      return { ...t, daysLate, buildName: build?.name || "Unknown", buildId: t.bus_build_id };
    })
    .sort((a, b) => b.daysLate - a.daysLate);

  return (
    <Card className="p-5 border-0 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center">
            <AlertTriangle className="w-4 h-4 text-red-500" />
          </div>
          <p className="font-semibold text-sm">Overdue Tasks</p>
        </div>
        {overdue.length > 0 && (
          <span className="text-xs font-bold bg-red-100 text-red-700 rounded-full px-2 py-0.5">
            {overdue.length}
          </span>
        )}
      </div>

      {overdue.length === 0 ? (
        <div className="flex flex-col items-center py-4 gap-1">
          <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center">
            <span className="text-emerald-600 text-lg">✓</span>
          </div>
          <p className="text-sm text-muted-foreground">All tasks on schedule</p>
        </div>
      ) : (
        <ul className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
          {overdue.map(t => (
            <li key={t.id}>
              <Link
                to={`/builds/${t.buildId}`}
                className="flex items-center gap-3 p-2.5 rounded-lg bg-red-50 hover:bg-red-100 transition-colors group border border-red-100"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-red-900 truncate">{t.title}</p>
                  <p className="text-[11px] text-red-600/70 truncate">{t.buildName}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-bold text-red-600">{t.daysLate}d late</p>
                  <p className="text-[10px] text-red-400">Due {format(parseISO(t.end_date), "MMM d")}</p>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-red-400 group-hover:text-red-600 transition-colors shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}