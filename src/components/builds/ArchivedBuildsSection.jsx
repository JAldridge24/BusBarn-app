import { useState } from "react";
import { ChevronDown, ChevronRight, Archive } from "lucide-react";
import BusBuildCard from "@/components/dashboard/BusBuildCard";
import BuildActionsMenu from "@/components/builds/BuildActionsMenu";

export default function ArchivedBuildsSection({ builds, tasks, currentUser }) {
  const [open, setOpen] = useState(false);

  if (builds.length === 0) return null;

  return (
    <div className="mt-8 border border-border rounded-xl overflow-hidden">
      {/* Collapsible header */}
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center gap-3 px-5 py-4 bg-slate-100 dark:bg-slate-800/60 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors text-left"
      >
        <div className="w-7 h-7 rounded-lg bg-slate-400/20 flex items-center justify-center shrink-0">
          <Archive className="w-4 h-4 text-slate-500" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
            Archived Builds
          </p>
          <p className="text-xs text-slate-400">
            {builds.length} build{builds.length !== 1 ? "s" : ""} — read-only, no new tasks
          </p>
        </div>
        <span className="text-xs text-slate-400 mr-2">{open ? "Collapse" : "Expand"}</span>
        {open
          ? <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          : <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
        }
      </button>

      {open && (
        <div className="p-4 bg-slate-50 dark:bg-slate-900/40">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 opacity-70">
            {builds.map(build => (
              <div key={build.id} className="relative group">
                <BusBuildCard build={build} tasks={tasks} />
                {currentUser?.role === "admin" && (
                  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <BuildActionsMenu build={build} tasks={tasks} currentUser={currentUser} />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}