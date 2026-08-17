import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckSquare, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

const priorityColors = {
  low: "bg-secondary text-secondary-foreground",
  medium: "bg-blue-100 text-blue-700",
  high: "bg-amber-100 text-amber-700",
  urgent: "bg-red-100 text-red-700",
};

export default function TemplateViewDialog({ template, open, onClose }) {
  const navigate = useNavigate();

  if (!template) return null;

  const handleSuggestEdit = () => {
    const message = encodeURIComponent(`Hey Admin, I have a suggestion for the "${template.title}" template...`);
    navigate(`/chat?prefill=${message}`);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{template.title}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-1">
          {template.description && (
            <p className="text-sm text-muted-foreground">{template.description}</p>
          )}

          <div className="flex items-center gap-2 flex-wrap">
             {template.phase && (
               <Badge 
                 className={cn(
                   "capitalize text-xs font-semibold",
                   template.phase === "general"
                     ? "bg-emerald-600 text-white"
                     : "bg-slate-100 text-slate-700"
                 )}
               >
                 {template.phase}
               </Badge>
             )}
            {template.priority && (
              <Badge className={cn("text-xs", priorityColors[template.priority])}>
                {template.priority}
              </Badge>
            )}
          </div>

          {(template.checklist?.length ?? 0) > 0 && (
            <div className="border-t pt-4">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-3">
                <CheckSquare className="w-3.5 h-3.5" />
                <span>{template.checklist.length} checklist step{template.checklist.length !== 1 ? "s" : ""}</span>
              </div>
              <div className="space-y-3">
                {template.checklist.map((item, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="w-4 h-4 rounded border border-border shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{item.text}</p>
                      {item.description && (
                        <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="flex items-center justify-between gap-2 sm:justify-between">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 text-muted-foreground"
            onClick={handleSuggestEdit}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Suggest Edit
          </Button>
          <Button variant="outline" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}