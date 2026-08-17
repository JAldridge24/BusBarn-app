import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CheckSquare, Search, Zap, Hammer, Droplets, Paintbrush, ClipboardCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const phaseConfig = {
  electrical: { label: "Electrical", icon: Zap, color: "text-amber-500 bg-amber-500/10" },
  carpentry:  { label: "Carpentry",  icon: Hammer, color: "text-orange-600 bg-orange-600/10" },
  plumbing:   { label: "Plumbing",   icon: Droplets, color: "text-blue-500 bg-blue-500/10" },
  finishing:  { label: "Finishing",  icon: Paintbrush, color: "text-violet-500 bg-violet-500/10" },
  inspection: { label: "Inspection", icon: ClipboardCheck, color: "text-emerald-500 bg-emerald-500/10" },
};

export default function TemplatePicker({ open, onClose, onSelect, templates }) {
  const [search, setSearch] = useState("");

  const filtered = templates.filter(t =>
    t.title.toLowerCase().includes(search.toLowerCase()) ||
    t.phase?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Choose a Template</DialogTitle>
        </DialogHeader>

        <div className="relative mb-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search templates..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
            autoFocus
          />
        </div>

        <div className="overflow-y-auto flex-1 space-y-2 pr-1">
          {filtered.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">No templates found</p>
          ) : (
            filtered.map(t => {
              const phase = phaseConfig[t.phase];
              const PhaseIcon = phase?.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => { onSelect(t); onClose(); }}
                  className="w-full text-left p-3.5 rounded-xl border border-border hover:border-accent hover:bg-accent/5 transition-all group"
                >
                  <div className="flex items-center gap-3">
                    {PhaseIcon && (
                      <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center shrink-0", phase.color.split(" ")[1])}>
                        <PhaseIcon className={cn("w-4 h-4", phase.color.split(" ")[0])} />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm group-hover:text-accent transition-colors">{t.title}</p>
                      {t.description && (
                        <p className="text-xs text-muted-foreground truncate mt-0.5">{t.description}</p>
                      )}
                      <div className="flex items-center gap-2 mt-1.5">
                        {phase && <Badge variant="outline" className="text-[10px] py-0">{phase.label}</Badge>}
                        {(t.checklist?.length ?? 0) > 0 && (
                          <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                            <CheckSquare className="w-3 h-3" />
                            {t.checklist.length} steps
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}