import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckSquare, Pencil, Trash2, Zap, Hammer, Droplets, Paintbrush, Search, Clipboard } from "lucide-react";
import { cn } from "@/lib/utils";
import { PHASE_COLORS } from "@/lib/phaseConfig";

const phaseIcons = {
  general: Clipboard,
  electrical: Zap,
  carpentry: Hammer,
  plumbing: Droplets,
  finishing: Paintbrush,
  inspection: Search,
};

const priorityColors = {
  low: "bg-secondary text-secondary-foreground",
  medium: "bg-blue-100 text-blue-700",
  high: "bg-amber-100 text-amber-700",
  urgent: "bg-red-100 text-red-700",
};

export default function TemplateCard({ template, onEdit, onDelete, isReadOnly = false }) {
  const config = PHASE_COLORS[template.phase];
  const PhaseIcon = phaseIcons[template.phase];

  return (
    <Card className="p-5 border-0 shadow-sm flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {PhaseIcon && config && (
            <div 
              className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border-2"
              style={{
                backgroundColor: config.hex + "20",
                borderColor: config.hex,
              }}
            >
              <PhaseIcon className="w-4.5 h-4.5" style={{ color: config.darkText, strokeWidth: 2.5 }} />
            </div>
          )}
          <h3 className="font-semibold text-sm leading-tight">{template.title}</h3>
        </div>
        {!isReadOnly && (
          <div className="flex gap-1 shrink-0">
            <Button variant="ghost" size="icon" className="w-7 h-7 text-muted-foreground hover:text-foreground" onClick={onEdit}>
              <Pencil className="w-3.5 h-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="w-7 h-7 text-muted-foreground hover:text-destructive" onClick={onDelete}>
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        )}
      </div>

      {template.description && (
        <p className="text-xs text-muted-foreground line-clamp-2">{template.description}</p>
      )}

      <div className="flex items-center gap-2 flex-wrap">
         {config && (
           <Badge 
             className={cn("text-[10px] font-semibold", config.badge)}
           >
             {config.label}
           </Badge>
         )}
         {template.priority && (
           <Badge variant="outline" className={cn("text-[10px]", priorityColors[template.priority])}>
             {template.priority}
           </Badge>
         )}
       </div>

      {(template.checklist?.length ?? 0) > 0 && (
        <div className="border-t pt-3 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2">
            <CheckSquare className="w-3.5 h-3.5" />
            <span>{template.checklist.length} checklist item{template.checklist.length !== 1 ? "s" : ""}</span>
          </div>
          {template.checklist.slice(0, 4).map((item, i) => (
            <div key={i} className="flex items-start gap-2 text-xs">
              <div className="w-3.5 h-3.5 rounded border border-border shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-foreground truncate block">{item.text}</span>
                {item.description && (
                  <span className="text-muted-foreground text-[10px] truncate block">{item.description}</span>
                )}
              </div>
            </div>
          ))}
          {template.checklist.length > 4 && (
            <p className="text-[10px] text-muted-foreground pl-5">
              +{template.checklist.length - 4} more items
            </p>
          )}
        </div>
      )}
    </Card>
  );
}